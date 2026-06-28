import express from 'express';
import cors    from 'cors';
import dotenv  from 'dotenv';
import { fetchNews }   from './fetchers/newsapi.js';
import { fetchReddit } from './fetchers/reddit.js';
import { analyzeSentiment } from './nlp/sentiment.js';
import { clusterDocuments } from './nlp/cluster.js';
import { expandQuerySynonyms } from './nlp/queryExpansion.js';
import { estimateBiasAI, aggregateBias } from './nlp/bias.js';
import { computeMetrics, compareModels, autoEvaluate } from './nlp/evaluation.js';

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

// In-memory cache for last search result (used by /api/explain)
let lastSearchCache = { nodes: [], perDocScores: [] };

// ── POST /api/search ──────────────────────────────────────────────
app.post('/api/search', async (req, res) => {
  const { query, expandQuery = true } = req.body;
  if (!query?.trim()) return res.status(400).json({ error: 'Query is required' });

  try {
    console.log(`\n🔍 Searching: "${query}"`);

    // Query expansion
    const queryExpansion  = expandQuerySynonyms(query, expandQuery);
    const effectiveQuery  = queryExpansion.expandedQuery;

    // Fetch from all sources in parallel
    const [newsArticles, redditPosts] = await Promise.all([
      fetchNews(query),
      fetchReddit(query),
    ]);

    const allDocs = [...newsArticles, ...redditPosts];
    console.log(`📄 Fetched ${allDocs.length} documents`);

    // Relevance filter
    const keywords = effectiveQuery.toLowerCase().split(/\s+/).filter(k => k.length > 2);
    const scored   = allDocs.map(doc => {
      let score = 0;
      const title = (doc.title || '').toLowerCase();
      const desc  = (doc.description || '').toLowerCase();
      keywords.forEach(kw => {
        if (title.includes(kw)) score += 3;
        if (desc.includes(kw))  score += 1;
      });
      return { ...doc, relevanceScore: score };
    });
    const relevant      = scored.filter(d => d.relevanceScore > 0);
    const docsToProcess = relevant.length >= 3 ? relevant : scored;

    if (!docsToProcess.length)
      return res.status(404).json({ error: `No articles found for "${query}". Try a different topic.` });

    console.log(`🎯 ${docsToProcess.length} documents to process`);

    // NLP: sentiment
    const withSentiment = await analyzeSentiment(docsToProcess);
    console.log('🧠 Sentiment done');

    // NLP: AI bias (parallel per doc, falls back to keyword if API slow)
    const withBias = await Promise.all(
      withSentiment.map(doc => estimateBiasAI(doc).then(b => ({ ...doc, ...b })))
    );
    console.log('⚖️  Bias done');

    // Clustering + BM25 + multi-model retrieval (async for AI summaries)
    const result = await clusterDocuments(withBias, query);
    console.log(`🎯 Clusters: ${result.clusters.length} | Echo: ${result.echoScore} | Dupes: ${result.duplicateLinks.length}`);

    // Aggregate bias
    const biasData = aggregateBias(result.nodes);

    // Cache for /api/explain
    lastSearchCache = {
      nodes:        result.nodes,
      perDocScores: result.retrievalComparison?.perDoc || [],
    };

    res.json({ query, ...result, queryExpansion, biasData });
  } catch (err) {
    console.error('Search error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// ── POST /api/feedback ────────────────────────────────────────────
app.post('/api/feedback', (req, res) => {
  const { relevantIds = [], irrelevantIds = [], perDocScores = [] } = req.body;
  if (!Array.isArray(relevantIds) || !Array.isArray(perDocScores))
    return res.status(400).json({ error: 'relevantIds and perDocScores arrays required' });

  try {
    const relevantSet = new Set(relevantIds);
    const modelComparison = compareModels(perDocScores, relevantSet);
    const bm25Ranked      = [...perDocScores].sort((a, b) => b.bm25 - a.bm25);
    const overallMetrics  = computeMetrics(bm25Ranked, relevantSet);

    const irrelevantSet  = new Set(irrelevantIds);
    const refinedRanking = [...perDocScores]
      .map(d => ({
        ...d,
        refinedScore: d.bm25
          + (relevantSet.has(d.id)   ?  2.0 : 0)
          + (irrelevantSet.has(d.id) ? -3.0 : 0),
      }))
      .sort((a, b) => b.refinedScore - a.refinedScore)
      .map(d => d.id);

    console.log(`📊 Feedback: ${relevantIds.length} relevant, ${irrelevantIds.length} irrelevant`);

    res.json({
      overallMetrics,
      modelComparison,
      refinedRanking,
      feedbackCount: relevantIds.length + irrelevantIds.length,
    });
  } catch (err) {
    console.error('Feedback error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// ── POST /api/auto-evaluate ───────────────────────────────────────
// LLM-as-Judge: auto-scores relevance without user clicks.
app.post('/api/auto-evaluate', async (req, res) => {
  const { query, perDocScores = [] } = req.body;
  if (!query || !perDocScores.length)
    return res.status(400).json({ error: 'query and perDocScores required' });

  try {
    // Enrich perDocScores with title/description from cache for reranker
    const enriched = perDocScores.map(d => {
      const cached = lastSearchCache.nodes.find(n => n.id === d.id);
      return { ...d, title: cached?.title || '', description: cached?.description || '' };
    });

    const result = await autoEvaluate(query, enriched);
    console.log(`🤖 Auto-evaluate: ${result.relevantIds.size} relevant via ${result.method}`);

    res.json({
      relevantIds:    [...result.relevantIds],
      method:         result.method,
      aiScores:       result.aiScores || [],
      overallMetrics: result.overallMetrics,
      modelComparison: result.modelComparison,
    });
  } catch (err) {
    console.error('Auto-evaluate error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// ── GET /api/explain/:docId ───────────────────────────────────────
// Returns per-document explainability data: BM25 term contributions + bias signals.
app.get('/api/explain/:docId', (req, res) => {
  const { docId } = req.params;
  const node = lastSearchCache.nodes.find(n => n.id === docId);
  if (!node) return res.status(404).json({ error: 'Document not found in cache. Run a search first.' });

  const scores = lastSearchCache.perDocScores.find(d => d.id === docId);

  res.json({
    id:          node.id,
    title:       node.title,
    source:      node.source,
    url:         node.url,
    // Retrieval explanation
    retrieval: {
      bm25Score:  scores?.bm25  || node.bm25Score  || 0,
      tfidfScore: scores?.tfidf || node.tfidfScore || 0,
      boolScore:  scores?.bool  || node.boolScore  || 0,
    },
    // Bias explanation
    bias: {
      biasScore:      node.biasScore,
      biasConfidence: node.biasConfidence,
      leaning:        node.leaning,
      method:         node.method,
      aiLabels:       node.aiLabels || null,
      aiScores:       node.aiScores || null,
      detectedSignals: node.detectedSignals || { left: [], right: [], center: [] },
    },
    // Cluster context
    cluster: {
      id:           node.cluster,
      label:        node.clusterLabel,
      narrativeCategory: node.narrativeCategory,
    },
    // Sentiment
    sentiment:   node.sentiment || 0,
    fringeScore: node.fringeScore || 0,
  });
});

// ── GET /api/health ───────────────────────────────────────────────
app.get('/api/health', (_, res) => res.json({
  status: 'ok',
  mode:   process.env.NEWS_API_KEY ? 'live' : 'mock',
  ai:     process.env.HUGGINGFACE_API_KEY ? 'enabled' : 'disabled',
  features: [
    'bm25', 'boolean', 'tfidf', 'clustering',
    'sentiment', 'ai-bias', 'ai-summaries', 'auto-evaluate',
    'explain', 'queryExpansion',
  ],
}));

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  const mode  = process.env.NEWS_API_KEY ? '🟢 LIVE'    : '🟡 MOCK';
  const aiMode = process.env.HUGGINGFACE_API_KEY ? '🤖 AI ON' : '📖 Keyword-only';
  console.log(`\n🚀 Echo Chamber backend on http://localhost:${PORT}`);
  console.log(`   Mode: ${mode}  |  AI: ${aiMode}`);
  console.log(`   Features: BM25 · TF-IDF · Boolean · AI Bias · AI Summaries · Auto-Evaluate · Explain\n`);
});
