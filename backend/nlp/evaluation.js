// ══════════════════════════════════════════════════════════════════
//  IR Evaluation Metrics  (v2 — LLM-as-Judge Auto-Evaluation)
//  Precision, Recall, F1, MAP, NDCG
//  + autoEvaluate(): uses HuggingFace cross-encoder to auto-score
//    relevance without requiring user feedback clicks.
// ══════════════════════════════════════════════════════════════════

import fetch from 'node-fetch';

const HF_RERANKER_URL = 'https://api-inference.huggingface.co/models/cross-encoder/ms-marco-MiniLM-L-6-v2';
const HF_KEY          = process.env.HUGGINGFACE_API_KEY || '';

/**
 * Compute standard IR evaluation metrics.
 * @param {Array<{id:string}>} rankedDocs - Documents in ranked order
 * @param {Set<string>} relevantIds - IDs marked relevant by user
 * @param {number} k - Cutoff for precision@k (default 10)
 */
export function computeMetrics(rankedDocs, relevantIds, k = 10) {
  if (!relevantIds || relevantIds.size === 0) {
    return { precision: 0, recall: 0, f1: 0, map: 0, ndcg: 0, precisionAtK: 0, k };
  }

  const topK = rankedDocs.slice(0, k);
  const R    = relevantIds.size;

  // Precision@k
  const retrievedRelevant = topK.filter(d => relevantIds.has(d.id)).length;
  const precisionAtK = k > 0 ? +(retrievedRelevant / k).toFixed(3) : 0;

  // Overall Precision & Recall across all docs
  const totalRetrieved       = rankedDocs.length;
  const allRetrievedRelevant = rankedDocs.filter(d => relevantIds.has(d.id)).length;
  const precision = totalRetrieved > 0 ? +(allRetrievedRelevant / totalRetrieved).toFixed(3) : 0;
  const recall    = R > 0 ? +(allRetrievedRelevant / R).toFixed(3) : 0;

  // F1
  const f1 = (precision + recall) > 0
    ? +(2 * precision * recall / (precision + recall)).toFixed(3)
    : 0;

  // MAP — Mean Average Precision
  let apSum = 0, relCount = 0;
  rankedDocs.forEach((doc, idx) => {
    if (relevantIds.has(doc.id)) {
      relCount++;
      apSum += relCount / (idx + 1);
    }
  });
  const map = R > 0 ? +(apSum / R).toFixed(3) : 0;

  // NDCG — Normalized Discounted Cumulative Gain (binary relevance)
  const dcg = rankedDocs.slice(0, k).reduce((sum, doc, idx) => {
    return sum + (relevantIds.has(doc.id) ? 1 : 0) / Math.log2(idx + 2);
  }, 0);
  const idcg = [...Array(Math.min(R, k))].reduce((s, _, i) => s + 1 / Math.log2(i + 2), 0) || 1;
  const ndcg = +(dcg / idcg).toFixed(3);

  return { precision, recall, f1, map, ndcg, precisionAtK, k };
}

/**
 * Compare the three retrieval models against user relevance feedback.
 */
export function compareModels(perDocScores, relevantIds) {
  if (!perDocScores?.length || !relevantIds?.size) {
    return { bm25: null, bool: null, tfidf: null };
  }
  const makeRanking = (field) => [...perDocScores].sort((a, b) => b[field] - a[field]);
  return {
    bm25:  computeMetrics(makeRanking('bm25'),  relevantIds),
    bool:  computeMetrics(makeRanking('bool'),  relevantIds),
    tfidf: computeMetrics(makeRanking('tfidf'), relevantIds),
  };
}

/**
 * LLM-as-Judge Auto-Evaluation.
 * Uses the ms-marco-MiniLM cross-encoder to score each doc against the query.
 * Returns a relevantIds Set (docs with score above threshold) + full metrics.
 *
 * @param {string} query - The original search query
 * @param {Array}  perDocScores - [{id, bm25, bool, tfidf, title, description}]
 * @param {number} threshold - Cross-encoder logit threshold for "relevant" (default 0)
 */
export async function autoEvaluate(query, perDocScores, threshold = 0) {
  if (!HF_KEY || !perDocScores?.length) {
    // Fallback: treat top-30% BM25 docs as relevant
    const sorted    = [...perDocScores].sort((a, b) => b.bm25 - a.bm25);
    const topN      = Math.max(1, Math.ceil(sorted.length * 0.3));
    const relevantIds = new Set(sorted.slice(0, topN).map(d => d.id));
    return { relevantIds, method: 'bm25-top30pct', modelComparison: compareModels(perDocScores, relevantIds), overallMetrics: computeMetrics([...perDocScores].sort((a,b)=>b.bm25-a.bm25), relevantIds) };
  }

  try {
    // Send all (query, doc) pairs in a single batched request
    const inputs = perDocScores.map(d => ({
      text:      query,
      text_pair: `${d.title || ''} ${d.description || ''}`.slice(0, 256),
    }));

    const resp = await fetch(HF_RERANKER_URL, {
      method:  'POST',
      headers: { Authorization: `Bearer ${HF_KEY}`, 'Content-Type': 'application/json' },
      body:    JSON.stringify({ inputs }),
      signal:  AbortSignal.timeout(15000),
    });

    if (!resp.ok) throw new Error(`HF reranker HTTP ${resp.status}`);
    const scores = await resp.json(); // array of numbers (logits)

    if (!Array.isArray(scores) || scores.length !== perDocScores.length) {
      throw new Error('Unexpected HF reranker response shape');
    }

    // Normalize logits: relevant if score > threshold (0 = decision boundary)
    const relevantIds = new Set(
      perDocScores.filter((_, i) => scores[i] > threshold).map(d => d.id)
    );

    // Ensure at least 1 relevant doc (take top-1 if nothing passes threshold)
    if (relevantIds.size === 0) {
      const topIdx = scores.indexOf(Math.max(...scores));
      relevantIds.add(perDocScores[topIdx].id);
    }

    const rankedByAI = perDocScores
      .map((d, i) => ({ ...d, aiScore: scores[i] }))
      .sort((a, b) => b.aiScore - a.aiScore);

    return {
      relevantIds,
      method:         'cross-encoder',
      aiScores:       rankedByAI.map(d => ({ id: d.id, score: +d.aiScore.toFixed(3) })),
      modelComparison: compareModels(perDocScores, relevantIds),
      overallMetrics:  computeMetrics(rankedByAI, relevantIds),
    };
  } catch (err) {
    console.warn('Auto-evaluate fallback:', err.message);
    // Fallback: top-30% BM25
    const sorted      = [...perDocScores].sort((a, b) => b.bm25 - a.bm25);
    const topN        = Math.max(1, Math.ceil(sorted.length * 0.3));
    const relevantIds = new Set(sorted.slice(0, topN).map(d => d.id));
    return { relevantIds, method: 'bm25-top30pct-fallback', modelComparison: compareModels(perDocScores, relevantIds), overallMetrics: computeMetrics(sorted, relevantIds) };
  }
}
