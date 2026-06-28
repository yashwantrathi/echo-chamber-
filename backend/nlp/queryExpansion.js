// ══════════════════════════════════════════════════════════════════
//  Query Expansion Module
//  Combines synonym-based expansion (static map) with existing PRF.
//  Zero external API calls — all local.
// ══════════════════════════════════════════════════════════════════

import { tokenize } from './bm25.js';

// ── Static synonym / related-term map ────────────────────────────
const SYNONYM_MAP = {
  // Climate / Environment
  'climate': ['global warming', 'climate change', 'carbon', 'greenhouse', 'emissions'],
  'warming': ['temperature rise', 'heat', 'climate change', 'global warming'],
  'energy': ['power', 'electricity', 'fuel', 'renewable', 'solar', 'wind'],
  'solar': ['photovoltaic', 'solar panel', 'renewable energy', 'clean energy'],
  'electric': ['EV', 'battery', 'electric vehicle', 'zero emission'],
  'pollution': ['emissions', 'carbon', 'smog', 'contamination', 'toxin'],
  'environment': ['ecology', 'nature', 'ecosystem', 'sustainability', 'green'],
  'carbon': ['CO2', 'emissions', 'greenhouse gas', 'carbon dioxide', 'footprint'],
  // Politics
  'election': ['vote', 'ballot', 'campaign', 'democracy', 'polling'],
  'president': ['executive', 'head of state', 'administration', 'commander'],
  'government': ['administration', 'policy', 'state', 'federal', 'congress'],
  'economy': ['GDP', 'recession', 'inflation', 'market', 'fiscal', 'trade'],
  'inflation': ['price rise', 'cost of living', 'CPI', 'monetary policy'],
  // Technology
  'ai': ['artificial intelligence', 'machine learning', 'deep learning', 'LLM', 'neural network'],
  'crypto': ['bitcoin', 'blockchain', 'cryptocurrency', 'digital currency', 'ethereum'],
  'tech': ['technology', 'software', 'digital', 'innovation', 'startup'],
  'cybersecurity': ['hacking', 'data breach', 'privacy', 'malware', 'ransomware'],
  // Health
  'vaccine': ['vaccination', 'immunization', 'jab', 'inoculation', 'mRNA'],
  'pandemic': ['outbreak', 'epidemic', 'COVID', 'virus', 'public health'],
  'cancer': ['oncology', 'tumor', 'carcinoma', 'chemotherapy', 'treatment'],
  'mental health': ['depression', 'anxiety', 'psychiatry', 'wellbeing', 'psychology'],
  // Finance
  'stock': ['equity', 'shares', 'market', 'NYSE', 'NASDAQ', 'trading'],
  'bank': ['financial institution', 'lending', 'credit', 'interest rate', 'Federal Reserve'],
  'tax': ['taxation', 'IRS', 'revenue', 'fiscal policy', 'deduction'],
  // General
  'war': ['conflict', 'military', 'armed forces', 'battle', 'invasion'],
  'crime': ['violence', 'murder', 'theft', 'law enforcement', 'police'],
  'education': ['school', 'university', 'learning', 'curriculum', 'academic'],
  'immigration': ['migrants', 'asylum', 'border', 'refugee', 'deportation'],
  'housing': ['real estate', 'rent', 'mortgage', 'property', 'affordable housing'],
};

// ── Main export ───────────────────────────────────────────────────
/**
 * Expands a query using the static synonym map.
 * @param {string} query - Original user query
 * @param {boolean} enabled - Whether expansion is active
 * @returns {{ originalQuery, expandedQuery, expansionTerms, method }}
 */
export function expandQuerySynonyms(query, enabled = true) {
  if (!enabled) {
    return { originalQuery: query, expandedQuery: query, expansionTerms: [], method: 'none' };
  }

  const queryLower = query.toLowerCase();
  const queryTokens = tokenize(query);
  const foundTerms = new Set();

  // Match against synonym map keys
  for (const [keyword, synonyms] of Object.entries(SYNONYM_MAP)) {
    if (queryLower.includes(keyword) || queryTokens.includes(keyword)) {
      synonyms.slice(0, 2).forEach(s => foundTerms.add(s));
    }
  }

  const expansionTerms = [...foundTerms].slice(0, 8);
  const expandedQuery = expansionTerms.length > 0
    ? `${query} ${expansionTerms.join(' ')}`
    : query;

  return {
    originalQuery: query,
    expandedQuery,
    expansionTerms,
    method: expansionTerms.length > 0 ? 'synonym' : 'none',
  };
}
