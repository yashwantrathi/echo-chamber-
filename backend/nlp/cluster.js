// Dynamic Topical Sub-Narrative Extraction via BM25 + K-Means (v2 — AI Summaries)
// Upgraded from raw TF-IDF to Okapi BM25 (k1=1.5, b=0.75)
// Extended: Multi-model scores, narrativeCategory, aiSummary (HuggingFace), timeline

import fetch from 'node-fetch';
import {
  extractBM25Features,
  scoreBM25vsQuery,
  detectNearDuplicates,
  computeEchoScore,
  expandQueryPRF,
} from './bm25.js';
import { scoreBooleanVsQuery, scoreTFIDFvsQuery, compareRetrievalModels } from './retrieval.js';

const HF_SUMMARY_URL = 'https://api-inference.huggingface.co/models/facebook/bart-large-cnn';
const HF_KEY         = process.env.HUGGINGFACE_API_KEY || '';

// ── Euclidean distance ────────────────────────────────────────────
function distance(a, b) {
  return Math.sqrt(a.reduce((sum, val, i) => sum + (val - b[i]) ** 2, 0));
}

// ── K-Means++ initialization ──────────────────────────────────────
function kMeansPlusPlus(features, k) {
  const centroids = [features[Math.floor(Math.random() * features.length)]];
  while (centroids.length < k) {
    const dists = features.map(f => Math.min(...centroids.map(c => distance(f, c))));
    const total = dists.reduce((a, b) => a + b, 0);
    let rand = Math.random() * total;
    for (let i = 0; i < features.length; i++) {
      rand -= dists[i];
      if (rand <= 0) { centroids.push(features[i]); break; }
    }
  }
  return centroids;
}

function kMeans(features, k = 4, maxIter = 40) {
  if (features.length < k) k = features.length;
  let centroids = kMeansPlusPlus(features, k);
  let assignments = new Array(features.length).fill(0);

  for (let iter = 0; iter < maxIter; iter++) {
    const newAssignments = features.map(f => {
      let minDist = Infinity, nearest = 0;
      centroids.forEach((c, i) => {
        const d = distance(f, c);
        if (d < minDist) { minDist = d; nearest = i; }
      });
      return nearest;
    });

    if (JSON.stringify(newAssignments) === JSON.stringify(assignments)) break;
    assignments = newAssignments;

    centroids = centroids.map((_, ci) => {
      const members = features.filter((_, i) => assignments[i] === ci);
      if (!members.length) return features[Math.floor(Math.random() * features.length)];
      return features[0].map((_, fi) =>
        members.reduce((s, m) => s + m[fi], 0) / members.length
      );
    });
  }

  return { assignments, centroids };
}

// ── Generate intra-cluster links ──────────────────────────────────
function generateClusterLinks(documents, assignments) {
  const links = [];
  const byCluster = {};
  assignments.forEach((clid, i) => {
    if (!byCluster[clid]) byCluster[clid] = [];
    byCluster[clid].push(i);
  });

  for (const clid in byCluster) {
    const group = byCluster[clid];
    if (group.length < 2) continue;
    const hub = group[0];
    for (let i = 1; i < group.length; i++) {
      links.push({ source: documents[hub].id, target: documents[group[i]].id, type: 'cluster' });
      if (i > 1 && Math.random() > 0.3) {
        const r = group[Math.floor(Math.random() * i)];
        links.push({ source: documents[group[i]].id, target: documents[r].id, type: 'cluster' });
      }
    }
  }
  return links;
}

const CLUSTER_COLORS = [
  { color: '#22c55e', emoji: '🔹' }, // Green
  { color: '#ef4444', emoji: '🔸' }, // Red
  { color: '#3b82f6', emoji: '🔷' }, // Blue
  { color: '#f59e0b', emoji: '🔶' }, // Yellow
];

// ── Narrative Category Assignment ─────────────────────────────────
// Uses sentiment + fringeScore to classify: supporting / opposing / neutral
function assignNarrativeCategory(doc, queryLower) {
  const title = (doc.title || '').toLowerCase();
  const desc  = (doc.description || '').toLowerCase();

  // Check if the doc's stance supports or opposes the main query topic
  const sentiment = doc.sentiment || 0;
  const fringeScore = doc.fringeScore || 0;
  const academicScore = doc.academicScore || 0;

  // Fringe / conspiratorial sources typically oppose mainstream narratives
  if (fringeScore > 2) return 'opposing';

  // Strong positive sentiment = supporting the query topic
  if (sentiment > 0.25) return 'supporting';

  // Strong negative or critical = opposing
  if (sentiment < -0.25 || (fringeScore > 0 && sentiment < 0)) return 'opposing';

  // Academic / balanced = neutral
  return 'neutral';
}

// ── Rule-Based fallback summary ──────────────────────────────────
function generateClusterSummaryFallback(members, topWords, avgSentiment) {
  const count     = members.length;
  const sentLabel = avgSentiment > 0.2 ? 'optimistic' : avgSentiment < -0.2 ? 'critical' : 'mixed';
  const sources   = [...new Set(members.map(m => m.source).filter(Boolean))].slice(0, 3);
  const sourceStr = sources.length ? `Sources include ${sources.join(', ')}.` : '';
  return `${count} article${count !== 1 ? 's' : ''} with a ${sentLabel} tone focusing on ${topWords}. ${sourceStr}`;
}

// ── AI Abstractive Cluster Summary via HuggingFace bart-large-cnn ─
async function generateClusterSummaryAI(members, topWords, avgSentiment) {
  const fallback = generateClusterSummaryFallback(members, topWords, avgSentiment);
  if (!HF_KEY || members.length === 0) return fallback;

  // Combine top-5 titles into a single text block for summarization
  const inputText = members
    .slice(0, 5)
    .map(m => m.title || '')
    .filter(Boolean)
    .join('. ');
  if (inputText.length < 40) return fallback;

  try {
    const resp = await fetch(HF_SUMMARY_URL, {
      method:  'POST',
      headers: { Authorization: `Bearer ${HF_KEY}`, 'Content-Type': 'application/json' },
      body:    JSON.stringify({
        inputs: inputText,
        parameters: { max_length: 80, min_length: 20, do_sample: false },
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!resp.ok) return fallback;
    const data = await resp.json();
    const summary = Array.isArray(data) ? data[0]?.summary_text : data?.summary_text;
    return summary?.trim() || fallback;
  } catch {
    return fallback;
  }
}

// ── Timeline Aggregation ──────────────────────────────────────────
function buildTimeline(members) {
  const buckets = {};
  members.forEach(m => {
    if (!m.publishedAt) return;
    const d = new Date(m.publishedAt);
    if (isNaN(d)) return;
    const key = d.toISOString().slice(0, 10); // YYYY-MM-DD
    buckets[key] = (buckets[key] || 0) + 1;
  });
  return Object.entries(buckets)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, count]) => ({ date, count }));
}

// ── Main export (async — awaits AI summaries) ────────────────────
export async function clusterDocuments(documents, query = '') {
  if (!documents.length) {
    return {
      nodes: [], links: [], clusters: [], echoScore: 0,
      duplicateLinks: [], expandedTerms: [],
      retrievalComparison: null, narrativeSplit: { supporting: [], opposing: [], neutral: [] },
    };
  }

  // 1. BM25 feature extraction
  const { features, vocab, df, docTokens, avgDL, N } = extractBM25Features(documents);

  // 2. Per-doc BM25 relevance score vs. the search query
  const bm25Scores = query
    ? scoreBM25vsQuery(query, docTokens, df, avgDL, N)
    : documents.map(() => 0);

  // 3. Boolean + TF-IDF scores (new multi-model retrieval)
  const boolScores  = query ? scoreBooleanVsQuery(query, docTokens) : documents.map(() => 0);
  const tfidfScores = query ? scoreTFIDFvsQuery(query, docTokens, df, N) : documents.map(() => 0);

  // 4. Retrieval model comparison
  const retrievalComparison = compareRetrievalModels(bm25Scores, boolScores, tfidfScores, documents);

  // 5. K-Means clustering on BM25 feature space
  const k = Math.min(4, documents.length);
  const { assignments, centroids } = kMeans(features, k);

  const queryLower = query.toLowerCase();

  // 6. Cluster summaries (top BM25-IDF terms per cluster)
  const clusterInfos = centroids.map((_, ci) => {
    const memberIndices = assignments
      .map((a, i) => (a === ci ? i : -1))
      .filter(i => i !== -1);
    const members = memberIndices.map(i => documents[i]);

    const clusterTf = {};
    memberIndices.forEach(idx => {
      docTokens[idx].forEach(w => clusterTf[w] = (clusterTf[w] || 0) + 1);
    });

    const topWords = Object.entries(clusterTf)
      .map(([w, tf]) => {
        const idf = Math.log((N - (df[w] || 0) + 0.5) / ((df[w] || 0) + 0.5) + 1);
        return { w, score: tf * idf };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .map(x => x.w)
      .join(', ') || 'General';

    const avgBm25 = memberIndices.length
      ? +(memberIndices.reduce((s, idx) => s + bm25Scores[idx], 0) / memberIndices.length).toFixed(2)
      : 0;

    const avgSentiment = +(members.reduce((s, n) => s + (n.sentiment || 0), 0) / (members.length || 1)).toFixed(2);

    // Timeline for this cluster
    const timeline = buildTimeline(members);

    // AI summary (placeholder — resolved below with Promise.all)
    const aiSummary = generateClusterSummaryFallback(members, topWords, avgSentiment);

    return {
      id: ci,
      label: `Topic: ${topWords}`,
      color: CLUSTER_COLORS[ci % CLUSTER_COLORS.length].color,
      emoji: CLUSTER_COLORS[ci % CLUSTER_COLORS.length].emoji,
      description: `Discussions centering around: ${topWords}`,
      count: members.length,
      avgSentiment,
      avgBm25,
      timeline,
      aiSummary,          // will be overwritten below
      _members: members,  // temp ref for AI summary generation
      _topWords: topWords,
    };
  });

  // 7. Build node objects with all retrieval scores
  const nodes = documents.map((doc, i) => {
    const clusterId = assignments[i];
    const cInfo = clusterInfos[clusterId];
    const bm25  = bm25Scores[i];
    const bool  = boolScores[i];
    const tfidf = tfidfScores[i];
    const size  = Math.round(3 + Math.max(bm25 * 1.2, (doc.credibility || 0.5) * 6));
    const narrativeCategory = assignNarrativeCategory(doc, queryLower);

    return {
      ...doc,
      cluster: clusterId,
      clusterLabel: cInfo.label,
      color: cInfo.color,
      bm25Score:  bm25,
      boolScore:  bool,
      tfidfScore: tfidf,
      size,
      narrativeCategory,
    };
  });

  // 8. Intra-cluster links
  const links = generateClusterLinks(nodes, assignments);

  // 9. Near-duplicate / story-syndication detection
  const duplicateLinks = detectNearDuplicates(features, nodes);

  // 10. Echo Chamber Polarization Score
  const echoScore = computeEchoScore(features, assignments);

  // 11. PRF Query Expansion
  const expandedTerms = query ? expandQueryPRF(query, docTokens, bm25Scores) : [];

  // 12. AI Cluster Summaries (parallel — one HF call per cluster)
  await Promise.all(
    clusterInfos.map(async (ci) => {
      ci.aiSummary = await generateClusterSummaryAI(ci._members, ci._topWords, ci.avgSentiment);
      delete ci._members;
      delete ci._topWords;
    })
  );

  // 13. Narrative split for Split-Reality view
  const narrativeSplit = {
    supporting: nodes.filter(n => n.narrativeCategory === 'supporting'),
    opposing:   nodes.filter(n => n.narrativeCategory === 'opposing'),
    neutral:    nodes.filter(n => n.narrativeCategory === 'neutral'),
  };

  return {
    nodes, links, clusters: clusterInfos, duplicateLinks, echoScore,
    expandedTerms, retrievalComparison, narrativeSplit,
  };
}
