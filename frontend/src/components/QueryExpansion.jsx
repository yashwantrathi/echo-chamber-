// Pseudo-Relevance Feedback — Query Expansion Banner
// Shows original query + terms discovered from top-BM25-ranked documents

export default function QueryExpansion({ query, terms }) {
  if (!terms || terms.length === 0) return null;

  return (
    <div className="qe-banner animate-in" role="status" aria-live="polite">
      <span className="qe-icon">🔬</span>
      <span className="qe-chip qe-chip-label">PRF Expanded</span>
      <span className="qe-original">{query}</span>
      <span className="qe-arrow">→</span>
      <div className="qe-terms">
        {terms.map(t => (
          <span key={t} className="qe-chip qe-chip-term">{t}</span>
        ))}
      </div>
    </div>
  );
}
