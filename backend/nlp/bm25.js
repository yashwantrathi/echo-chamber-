// ══════════════════════════════════════════════════════════════════
//  IR Engine: BM25 + Near-Duplicate Detection + Echo Score + PRF
//  BM25 (Robertson & Sparck Jones, 1994) — k1=1.5, b=0.75
// ══════════════════════════════════════════════════════════════════

const K1 = 1.5;   // term-frequency saturation
const B  = 0.75;  // length normalisation

const STOP_WORDS = new Set([
  'the','and','to','of','a','in','that','is','for','it','on','with','as','this','by',
  'at','an','be','from','or','are','not','have','was','but','they','you','which','their',
  'has','can','all','we','will','more','about','what','when','there','if','out','up','so',
  'do','who','would','them','some','could','other','than','then','also','only','into','its',
  'these','any','new','how','just','like','now','even','been','our','over','well','most',
  'where','may','after','before','much','many','those','should','because','such','says',
  'said','according','get','one','two','three','first','last','year','years',
]);

export function tokenize(text) {
  return (text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length > 2 && !STOP_WORDS.has(w));
}

// ── Cosine similarity between two L2-normalised vectors ──────────
export function cosineSim(a, b) {
  let dot = 0;
  for (let i = 0; i < a.length; i++) dot += a[i] * b[i];
  return Math.max(0, Math.min(1, dot)); // already normalised → dot = cosine
}

// ── Build BM25 feature matrix ─────────────────────────────────────
export function extractBM25Features(documents) {
  const docTokens = documents.map(d =>
    tokenize(`${d.title} ${d.description || ''}`)
  );

  // Document frequency
  const df = {};
  docTokens.forEach(tokens => {
    new Set(tokens).forEach(w => df[w] = (df[w] || 0) + 1);
  });

  const N    = documents.length;
  const avgDL = docTokens.reduce((s, t) => s + t.length, 0) / (N || 1);

  // Top-200 vocab by document frequency
  const vocab = Object.keys(df)
    .sort((a, b) => df[b] - df[a])
    .slice(0, 200);

  const features = docTokens.map(tokens => {
    const tf = {};
    tokens.forEach(w => tf[w] = (tf[w] || 0) + 1);
    const dl = tokens.length;

    const vec = vocab.map(v => {
      const tfv = tf[v] || 0;
      if (tfv === 0) return 0;
      // BM25 IDF — always positive
      const idf = Math.log((N - (df[v] || 0) + 0.5) / ((df[v] || 0) + 0.5) + 1);
      // BM25 TF with length normalisation
      const bm25tf = tfv * (K1 + 1) / (tfv + K1 * (1 - B + B * dl / avgDL));
      return idf * bm25tf;
    });

    // L2 normalise so cosine = dot product
    const mag = Math.sqrt(vec.reduce((s, v) => s + v * v, 0)) || 1;
    return vec.map(v => v / mag);
  });

  return { features, vocab, df, docTokens, avgDL, N };
}

// ── Per-document BM25 score vs. the search query ─────────────────
export function scoreBM25vsQuery(query, docTokens, df, avgDL, N) {
  const qTerms = tokenize(query);
  return docTokens.map(tokens => {
    const tf = {};
    tokens.forEach(w => tf[w] = (tf[w] || 0) + 1);
    const dl = tokens.length;

    let score = 0;
    qTerms.forEach(qt => {
      const tfv = tf[qt] || 0;
      if (!tfv) return;
      const idf = Math.log((N - (df[qt] || 0) + 0.5) / ((df[qt] || 0) + 0.5) + 1);
      score += idf * tfv * (K1 + 1) / (tfv + K1 * (1 - B + B * dl / avgDL));
    });
    return +score.toFixed(2);
  });
}

// ── Near-duplicate / story-syndication detection ──────────────────
// Two articles are "duplicate" if their BM25 vectors have cosine ≥ threshold
// AND they come from different sources (same source = expected duplicate)
export function detectNearDuplicates(features, documents, threshold = 0.72) {
  const dupes = [];
  for (let i = 0; i < features.length; i++) {
    for (let j = i + 1; j < features.length; j++) {
      if (documents[i].source === documents[j].source) continue;
      const sim = cosineSim(features[i], features[j]);
      if (sim >= threshold) {
        dupes.push({
          source: documents[i].id,
          target: documents[j].id,
          similarity: +sim.toFixed(3),
          type: 'duplicate',
        });
      }
    }
  }
  return dupes;
}

// ── Echo Chamber Polarization Score (0–100) ───────────────────────
// Measures how isolated narrative clusters are from each other.
// Formula: (avgIntra - avgInter) / (avgIntra + avgInter + ε) → [0,1] → ×100
// High score = tightly cohesive clusters that are far apart = strong echo chambers
export function computeEchoScore(features, assignments) {
  const clusterMap = {};
  assignments.forEach((ci, i) => {
    if (!clusterMap[ci]) clusterMap[ci] = [];
    clusterMap[ci].push(features[i]);
  });

  const ids = Object.keys(clusterMap);
  if (ids.length < 2) return 0;

  // Avg intra-cluster cosine similarity
  let intraSum = 0, intraCount = 0;
  ids.forEach(ci => {
    const m = clusterMap[ci];
    for (let i = 0; i < m.length; i++) {
      for (let j = i + 1; j < m.length; j++) {
        intraSum += cosineSim(m[i], m[j]);
        intraCount++;
      }
    }
  });
  const avgIntra = intraCount > 0 ? intraSum / intraCount : 0.5;

  // Avg inter-cluster cosine similarity
  let interSum = 0, interCount = 0;
  for (let ci = 0; ci < ids.length; ci++) {
    for (let cj = ci + 1; cj < ids.length; cj++) {
      clusterMap[ids[ci]].forEach(a => {
        clusterMap[ids[cj]].forEach(b => {
          interSum += cosineSim(a, b);
          interCount++;
        });
      });
    }
  }
  const avgInter = interCount > 0 ? interSum / interCount : 0;

  const raw = (avgIntra - avgInter) / (avgIntra + avgInter + 1e-9);
  return Math.round(Math.max(0, Math.min(100, raw * 100)));
}

// ── Pseudo-Relevance Feedback (Rocchio/PRF) ───────────────────────
// Top-k BM25-ranked docs → extract expansion terms not already in query
// Returns up to 6 high-frequency terms from the top-5 docs
export function expandQueryPRF(query, docTokens, bm25Scores) {
  const queryTerms = new Set(tokenize(query));

  // Rank docs by BM25 score, take top 5
  const ranked = bm25Scores
    .map((s, i) => ({ idx: i, score: s }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);

  const termFreq = {};
  ranked.forEach(({ idx }) => {
    (docTokens[idx] || []).forEach(w => {
      if (!queryTerms.has(w)) termFreq[w] = (termFreq[w] || 0) + 1;
    });
  });

  // Only terms appearing in ≥2 top docs — these are truly co-occurring expansion terms
  return Object.entries(termFreq)
    .filter(([, c]) => c >= 2)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 6)
    .map(([w]) => w);
}
