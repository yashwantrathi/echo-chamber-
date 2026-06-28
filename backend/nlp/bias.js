// ══════════════════════════════════════════════════════════════════
//  Bias Analysis Module  (v2 — AI-Powered)
//  Primary:  HuggingFace Zero-Shot Classification (bart-large-mnli)
//  Fallback: Keyword signal sets (fast, synchronous)
//  Returns biasScore in [-1, +1]: negative = left, positive = right.
// ══════════════════════════════════════════════════════════════════

import fetch from 'node-fetch';

const HF_API_URL = 'https://api-inference.huggingface.co/models/facebook/bart-large-mnli';
const HF_KEY     = process.env.HUGGINGFACE_API_KEY || '';

// ── Keyword signal sets (fast fallback) ───────────────────────────
const LEFT_SIGNALS = new Set([
  'social justice','equity','inequality','systemic','marginalized','intersectional',
  'progressive','reform','regulate','public health','universal healthcare','climate action',
  'green new deal','labor rights','union','minimum wage','affordable','welfare',
  'gun control','immigration reform','asylum','renewable energy','sustainability',
  'diversity','inclusion','civil rights','racial justice','protest','demonstration',
  'corporate greed','wealth tax','redistribution','single payer','student debt',
]);

const RIGHT_SIGNALS = new Set([
  'free market','deregulation','lower taxes','tax cut','second amendment','gun rights',
  'border security','illegal immigration','election integrity','voter fraud','deep state',
  'mainstream media','fake news','big government','socialism','communist','radical left',
  'cancel culture','woke','traditional values','religious freedom','pro-life','family values',
  'fiscal conservative','national sovereignty','America first','law and order',
  'defund','crime wave','antifa','CRT','great replacement','globalist',
]);

const CENTER_SIGNALS = new Set([
  'bipartisan','compromise','moderate','centrist','pragmatic','evidence-based',
  'research','study','data','analysis','expert','peer-reviewed','scientist',
  'fact-check','nonpartisan','independent','objective','balanced',
]);

// ── Source-level baseline leaning ─────────────────────────────────
const SOURCE_LEANING = {
  'nature energy': -0.05, 'science': -0.05, 'pnas': -0.05, 'nature climate change': -0.1,
  'mit technology review': -0.1, 'financial times': 0.05, 'reuters': 0.0,
  'ap news': 0.0, 'bbc': -0.1, 'bloomberg': 0.1, 'the guardian': -0.3,
  'the new york times': -0.25, 'washington post': -0.2, 'cbc': -0.1,
  'techcrunch': -0.05, 'r/science': -0.1, 'r/environment': -0.2,
  'r/news': 0.0, 'r/worldnews': 0.0, 'r/politics': -0.2, 'r/solar': -0.15,
  'r/electricvehicles': -0.1, 'r/worldpolitics': 0.1,
  'r/conspiracy': 0.4, 'r/climateskeptics': 0.35,
};

// ── Synchronous keyword-based bias estimate (fast fallback) ───────
function estimateBiasKeyword(doc) {
  const text  = `${doc.title || ''} ${doc.description || ''}`.toLowerCase();
  const words = text.split(/\W+/);

  let leftHits = 0, rightHits = 0, centerHits = 0;
  for (const signal of LEFT_SIGNALS)   { if (text.includes(signal)) leftHits++;   }
  for (const signal of RIGHT_SIGNALS)  { if (text.includes(signal)) rightHits++;  }
  for (const signal of CENTER_SIGNALS) { if (text.includes(signal)) centerHits++; }
  for (const word of words) {
    if (LEFT_SIGNALS.has(word))   leftHits++;
    if (RIGHT_SIGNALS.has(word))  rightHits++;
    if (CENTER_SIGNALS.has(word)) centerHits++;
  }

  const sourceKey  = (doc.source || '').toLowerCase();
  const sourceBias = SOURCE_LEANING[sourceKey] ?? 0;
  const total      = leftHits + rightHits + centerHits || 1;
  const textBias   = (rightHits - leftHits) / total;
  const rawBias    = textBias * 0.6 + sourceBias * 0.4;
  const biasScore  = +Math.max(-1, Math.min(1, rawBias)).toFixed(3);

  const signalStrength  = Math.min(1, (leftHits + rightHits) / 5);
  const sourceKnown     = sourceKey in SOURCE_LEANING ? 0.4 : 0;
  const biasConfidence  = +Math.min(1, signalStrength + sourceKnown).toFixed(2);
  const leaning         = biasScore < -0.15 ? 'left' : biasScore > 0.15 ? 'right' : 'center';

  // Also return raw signal hits for the ExplainPanel
  const detectedSignals = {
    left:   [...LEFT_SIGNALS].filter(s   => text.includes(s)),
    right:  [...RIGHT_SIGNALS].filter(s  => text.includes(s)),
    center: [...CENTER_SIGNALS].filter(s => text.includes(s)),
  };

  return { biasScore, biasConfidence, leaning, detectedSignals, method: 'keyword' };
}

// ── AI Zero-Shot bias estimation via HuggingFace ──────────────────
/**
 * Calls bart-large-mnli to classify the document text into
 * ["left-leaning", "right-leaning", "centrist"].
 * Returns a biasScore in [-1, +1].
 * Falls back to keyword method if API call fails or key is missing.
 */
export async function estimateBiasAI(doc) {
  const keywordResult = estimateBiasKeyword(doc); // always compute as fallback

  if (!HF_KEY) return keywordResult; // no key → use keyword only

  const inputText = `${doc.title || ''} ${doc.description || ''}`.slice(0, 512).trim();
  if (inputText.length < 20) return keywordResult; // too short for ZSC

  try {
    const resp = await fetch(HF_API_URL, {
      method:  'POST',
      headers: { Authorization: `Bearer ${HF_KEY}`, 'Content-Type': 'application/json' },
      body:    JSON.stringify({
        inputs: inputText,
        parameters: { candidate_labels: ['left-leaning', 'right-leaning', 'centrist'] },
      }),
      signal: AbortSignal.timeout(8000), // 8-second timeout
    });

    if (!resp.ok) return keywordResult;

    const data = await resp.json();
    if (!data?.labels || !data?.scores) return keywordResult;

    // Map HF output → biasScore [-1,+1]
    const labelMap = { 'left-leaning': -1, 'centrist': 0, 'right-leaning': 1 };
    const sourceKey  = (doc.source || '').toLowerCase();
    const sourceBias = SOURCE_LEANING[sourceKey] ?? 0;

    // Weighted sum of label scores
    let aiRawBias = 0;
    data.labels.forEach((lbl, idx) => {
      aiRawBias += (labelMap[lbl] ?? 0) * data.scores[idx];
    });

    // Blend: AI 70% + source baseline 30%
    const rawBias    = aiRawBias * 0.7 + sourceBias * 0.3;
    const biasScore  = +Math.max(-1, Math.min(1, rawBias)).toFixed(3);
    const topScore   = Math.max(...data.scores);
    const biasConfidence = +Math.min(1, topScore * 0.8 + (sourceKey in SOURCE_LEANING ? 0.2 : 0)).toFixed(2);
    const leaning    = biasScore < -0.15 ? 'left' : biasScore > 0.15 ? 'right' : 'center';

    return {
      biasScore,
      biasConfidence,
      leaning,
      detectedSignals: keywordResult.detectedSignals, // keep keyword signals for explain panel
      aiLabels:   data.labels,
      aiScores:   data.scores,
      method:     'ai',
    };
  } catch {
    return keywordResult; // fallback silently
  }
}

/**
 * Synchronous fallback — used when async AI is not available.
 * Kept for backward compatibility.
 */
export function estimateBias(doc) {
  return estimateBiasKeyword(doc);
}

/**
 * Aggregate bias stats across a collection of documents.
 */
export function aggregateBias(documents) {
  const docs = documents.filter(d => d.biasScore !== undefined);
  if (!docs.length) return { avgBias: 0, leftCount: 0, centerCount: 0, rightCount: 0, distribution: [] };

  let leftCount = 0, centerCount = 0, rightCount = 0;
  let biasSum = 0;
  docs.forEach(d => {
    biasSum += d.biasScore;
    if (d.biasScore < -0.15)      leftCount++;
    else if (d.biasScore > 0.15)  rightCount++;
    else                          centerCount++;
  });

  const avgBias = +(biasSum / docs.length).toFixed(3);
  const distribution = docs.map(d => ({
    id:             d.id,
    source:         d.source,
    biasScore:      d.biasScore,
    biasConfidence: d.biasConfidence,
    leaning:        d.leaning,
    color:          d.color,
    method:         d.method,
  }));

  return { avgBias, leftCount, centerCount, rightCount, distribution };
}
