// ══════════════════════════════════════════════════════════════════
//  Multi-Model Retrieval Engine
//  Models: Boolean Retrieval | Vector Space (TF-IDF + Cosine)
//  Reuses tokenize() from bm25.js for consistency
// ══════════════════════════════════════════════════════════════════

import { tokenize } from './bm25.js';

// ── Boolean Retrieval ─────────────────────────────────────────────
// Returns a score in [0, 1]: fraction of query terms matched.
// Score of 1.0 = all terms present (strict AND), lower = partial.
export function scoreBooleanVsQuery(query, docTokens) {
  const qTerms = tokenize(query);
  if (qTerms.length === 0) return docTokens.map(() => 0);

  return docTokens.map(tokens => {
    const tokenSet = new Set(tokens);
    const matched = qTerms.filter(qt => tokenSet.has(qt)).length;
    return +(matched / qTerms.length).toFixed(3);
  });
}

// ── TF-IDF Vector Space Retrieval ────────────────────────────────
// Builds TF-IDF vectors for docs and query, scores via cosine similarity.
// df and N are passed from the BM25 feature extraction (shared computation).
export function scoreTFIDFvsQuery(query, docTokens, df, N) {
  const qTerms = tokenize(query);
  if (qTerms.length === 0) return docTokens.map(() => 0);

  // Query TF-IDF vector
  const qTf = {};
  qTerms.forEach(w => qTf[w] = (qTf[w] || 0) + 1);

  // IDF helper
  const idf = (w) => Math.log((N + 1) / ((df[w] || 0) + 1)) + 1; // smoothed

  // Query vector (only over query terms)
  const qVec = qTerms.map(w => qTf[w] * idf(w));
  const qMag = Math.sqrt(qVec.reduce((s, v) => s + v * v, 0)) || 1;

  return docTokens.map(tokens => {
    const tf = {};
    tokens.forEach(w => tf[w] = (tf[w] || 0) + 1);
    const dl = tokens.length || 1;

    // Document vector projection onto query term dimensions
    let dot = 0;
    let docMagSq = 0;

    qTerms.forEach((w, i) => {
      const dVal = (tf[w] || 0) / dl * idf(w);
      dot += qVec[i] / qMag * dVal;
      docMagSq += dVal * dVal;
    });

    const docMag = Math.sqrt(docMagSq) || 1;
    const cosine = dot / docMag;
    return +Math.max(0, cosine).toFixed(3);
  });
}

// ── Retrieval Model Comparison ────────────────────────────────────
// Given all three score arrays, rank docs per model and produce comparison stats.
export function compareRetrievalModels(bm25Scores, boolScores, tfidfScores, documents) {
  const rank = (scores) =>
    scores
      .map((s, i) => ({ i, score: s }))
      .sort((a, b) => b.score - a.score)
      .map((x, rank) => ({ ...x, rank: rank + 1 }))
      .sort((a, b) => a.i - b.i);

  const bm25Ranked  = rank(bm25Scores);
  const boolRanked  = rank(boolScores);
  const tfidfRanked = rank(tfidfScores);

  // Agreement: average rank correlation (Spearman approximation)
  const spearman = (rankA, rankB) => {
    const n = rankA.length;
    if (n < 2) return 1;
    const dSq = rankA.reduce((s, a) => {
      const b = rankB.find(x => x.i === a.i);
      return s + (a.rank - b.rank) ** 2;
    }, 0);
    return +(1 - (6 * dSq) / (n * (n * n - 1))).toFixed(3);
  };

  return {
    modelAgreement: {
      bm25_vs_tfidf:  spearman(bm25Ranked, tfidfRanked),
      bm25_vs_bool:   spearman(bm25Ranked, boolRanked),
      tfidf_vs_bool:  spearman(tfidfRanked, boolRanked),
    },
    // Top-5 per model for frontend comparison panel
    top5: {
      bm25:  bm25Ranked.sort((a,b) => a.rank - b.rank).slice(0,5).map(x => documents[x.i]?.id),
      bool:  boolRanked.sort((a,b) => a.rank - b.rank).slice(0,5).map(x => documents[x.i]?.id),
      tfidf: tfidfRanked.sort((a,b) => a.rank - b.rank).slice(0,5).map(x => documents[x.i]?.id),
    },
    // Per-document scores for all models
    perDoc: documents.map((doc, i) => ({
      id: doc.id,
      bm25:  bm25Scores[i],
      bool:  boolScores[i],
      tfidf: tfidfScores[i],
    })),
  };
}
