import fetch from 'node-fetch';

// VADER-inspired word lists for local sentiment fallback
const POSITIVE = new Set([
  'good','great','excellent','amazing','positive','success','improve','breakthrough',
  'hope','growth','progress','innovation','solution','advance','benefit','thrive',
  'record','historic','win','victory','revolutionary','unprecedented','affordable',
  'clean','green','sustainable','efficient','powerful','effective','achieve','surge',
  'boom','rise','increase','accelerate','bright','promising','exciting','landmark',
]);

const NEGATIVE = new Set([
  'bad','crisis','disaster','negative','fail','decline','threat','danger','problem',
  'concern','risk','collapse','warning','severe','harmful','catastrophic','alarm',
  'devastating','worst','emergency','urgent','critical','dire','unprecedented',
  'terrifying','abandon','refuse','deny','corrupt','scam','fraud','lie','hidden',
  'control','agenda','fear','collapse','breaking','loses','destroy','damage','kill',
]);

// Fringe/conspiracy indicators for ideological scoring
const FRINGE_SIGNALS = new Set([
  'conspiracy','agenda','globalist','elites','hidden','leaked','secret','they',
  'chemtrail','geoengineering','control','plandemic','great reset','wef','pretext',
  'scam','fraud','weaponized','burying','nobody talking','nobody reporting',
]);

const ACADEMIC_SIGNALS = new Set([
  'study','research','analysis','meta-analysis','systematic review','data','model',
  'framework','journal','published','peer-reviewed','longitudinal','cohort',
  'methodology','quantify','estimate','inference','bayesian','probabilistic',
]);

function localSentiment(text) {
  const lower = text.toLowerCase();
  const words = lower.split(/\W+/);
  let score = 0;
  let posCount = 0, negCount = 0;

  for (const word of words) {
    if (POSITIVE.has(word)) { score += 0.15; posCount++; }
    if (NEGATIVE.has(word)) { score -= 0.15; negCount++; }
  }

  return Math.max(-1, Math.min(1, score));
}

function detectIdeologicalType(doc) {
  const text = `${doc.title} ${doc.description} ${doc.source}`.toLowerCase();
  const words = text.split(/\W+/);

  let fringeScore = 0;
  let academicScore = 0;

  for (const word of words) {
    if (FRINGE_SIGNALS.has(word)) fringeScore++;
    if (ACADEMIC_SIGNALS.has(word)) academicScore++;
  }

  // Reddit conspiracy subreddits are strong signals
  if (doc.source?.includes('conspiracy') || doc.source?.includes('skeptic')) {
    fringeScore += 3;
  }
  if (doc.source?.includes('r/science') || doc.source?.includes('r/environment')) {
    academicScore += 2;
  }

  return { fringeScore, academicScore };
}

async function huggingFaceSentiment(texts) {
  const API_URL = 'https://api-inference.huggingface.co/models/distilbert-base-uncased-finetuned-sst-2-english';
  const BATCH_SIZE = 5;
  const allScores = [];

  try {
    for (let i = 0; i < texts.length; i += BATCH_SIZE) {
      const batch = texts.slice(i, i + BATCH_SIZE);
      const response = await fetch(API_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.HUGGINGFACE_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ inputs: batch }),
      });

      if (response.status === 503) {
        // Model is loading — wait and retry once
        console.warn('HuggingFace model loading, retrying in 10s...');
        await new Promise(r => setTimeout(r, 10000));
        const retry = await fetch(API_URL, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${process.env.HUGGINGFACE_API_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ inputs: batch }),
        });
        if (!retry.ok) throw new Error(`HuggingFace API returned ${retry.status}`);
        const retryResults = await retry.json();
        retryResults.forEach(r => {
          if (!Array.isArray(r)) { allScores.push(0); return; }
          const pos = r.find(x => x.label === 'POSITIVE')?.score || 0.5;
          allScores.push((pos - 0.5) * 2);
        });
      } else {
        if (!response.ok) throw new Error(`HuggingFace API returned ${response.status}`);
        const results = await response.json();
        results.forEach(r => {
          if (!Array.isArray(r)) { allScores.push(0); return; }
          const pos = r.find(x => x.label === 'POSITIVE')?.score || 0.5;
          allScores.push((pos - 0.5) * 2);
        });
      }

      // Small delay between batches to avoid rate limiting
      if (i + BATCH_SIZE < texts.length) {
        await new Promise(r => setTimeout(r, 500));
      }
    }
    return allScores;
  } catch (err) {
    console.warn('HuggingFace API failed, using local sentiment:', err.message);
    return null;
  }
}

export async function analyzeSentiment(documents) {
  const texts = documents.map(d => `${d.title}. ${d.description || ''}`.slice(0, 512));

  // Try HuggingFace if key is provided
  let hfScores = null;
  if (process.env.HUGGINGFACE_API_KEY) {
    hfScores = await huggingFaceSentiment(texts);
  }

  // Source credibility weights (0-1 scale, used for node size)
  const SOURCE_CREDIBILITY = {
    'nature energy': 0.98, 'science': 0.97, 'pnas': 0.97, 'nature climate change': 0.96,
    'geophysical research letters': 0.95, 'journal of climate': 0.95, 'nature methods': 0.95,
    'annual review of environment': 0.94, 'global change biology': 0.93,
    'mit technology review': 0.88, 'financial times': 0.85, 'reuters': 0.84,
    'ap news': 0.83, 'bbc': 0.82, 'bloomberg': 0.82, 'the guardian': 0.80,
    'the new york times': 0.80, 'washington post': 0.79, 'cbc': 0.78,
    'techcrunch': 0.72, 'r/science': 0.65, 'r/environment': 0.60,
    'r/news': 0.55, 'r/worldnews': 0.53, 'r/politics': 0.50, 'r/solar': 0.50,
    'r/electricvehicles': 0.48, 'r/worldpolitics': 0.35,
    'r/conspiracy': 0.10, 'r/climateskeptics': 0.10,
  };

  return documents.map((doc, i) => {
    const text = texts[i];
    const sentiment = hfScores ? hfScores[i] : localSentiment(text);
    const { fringeScore, academicScore } = detectIdeologicalType(doc);

    const sourceKey = (doc.source || '').toLowerCase();
    const credibility = SOURCE_CREDIBILITY[sourceKey] ?? 0.5;

    return {
      ...doc,
      sentiment,              // -1 (very negative) to 1 (very positive)
      fringeScore,            // higher = more conspiratorial
      academicScore,          // higher = more research-oriented
      credibility,            // 0-1, drives node size
    };
  });
}
