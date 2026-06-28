import { useState, useCallback } from 'react';

const API_URL      = 'http://localhost:3001/api/search';
const FEEDBACK_URL = 'http://localhost:3001/api/feedback';

export function useSearch() {
  const [state, setState] = useState({
    status: 'idle', // idle | loading | done | error
    query: '',
    nodes: [],
    links: [],
    clusters: [],
    echoScore: 0,
    duplicateLinks: [],
    expandedTerms: [],
    // ── New fields ──────────────────────────────
    queryExpansion: null,       // { originalQuery, expandedQuery, expansionTerms, method }
    biasData: null,             // { avgBias, leftCount, centerCount, rightCount, distribution }
    retrievalComparison: null,  // { modelAgreement, top5, perDocScores }
    narrativeSplit: null,       // { supporting[], opposing[], neutral[] }
    // ────────────────────────────────────────────
    error: null,
    step: 0,
  });

  const search = useCallback(async (query, expandQuery = true) => {
    if (!query.trim()) return;

    setState(s => ({ ...s, status: 'loading', query, step: 0, error: null }));

    const stepTimer = setInterval(() => {
      setState(s => ({ ...s, step: Math.min(s.step + 1, 3) }));
    }, 900);

    try {
      const res = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query, expandQuery }),
      });

      clearInterval(stepTimer);

      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: 'Server error' }));
        throw new Error(err.error || `HTTP ${res.status}`);
      }

      const data = await res.json();
      setState({
        status: 'done',
        query,
        nodes: data.nodes || [],
        links: data.links || [],
        clusters: data.clusters || [],
        echoScore: data.echoScore ?? 0,
        duplicateLinks: data.duplicateLinks || [],
        expandedTerms: data.expandedTerms || [],
        queryExpansion: data.queryExpansion || null,
        biasData: data.biasData || null,
        retrievalComparison: data.retrievalComparison || null,
        narrativeSplit: data.narrativeSplit || null,
        error: null,
        step: 3,
      });
    } catch (err) {
      clearInterval(stepTimer);
      setState(s => ({ ...s, status: 'error', error: err.message }));
    }
  }, []);

  const reset = useCallback(() => {
    setState({
      status: 'idle', query: '', nodes: [], links: [], clusters: [],
      echoScore: 0, duplicateLinks: [], expandedTerms: [],
      queryExpansion: null, biasData: null, retrievalComparison: null,
      narrativeSplit: null, error: null, step: 0,
    });
  }, []);

  return { ...state, search, reset };
}
