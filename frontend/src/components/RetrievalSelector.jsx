import { useState } from 'react';

const MODELS = [
  { id: 'bm25',  label: 'BM25',       desc: 'Okapi BM25 — probabilistic TF-IDF with length normalization', color: '#6366f1' },
  { id: 'tfidf', label: 'TF-IDF',     desc: 'Vector Space Model — TF-IDF cosine similarity',               color: '#3b82f6' },
  { id: 'bool',  label: 'Boolean',    desc: 'Boolean Retrieval — fraction of query terms matched',          color: '#22c55e' },
];

/**
 * @param {{ activeModel, onModelChange, retrievalComparison, nodes }}
 */
export default function RetrievalSelector({ activeModel, onModelChange, retrievalComparison }) {
  const [expanded, setExpanded] = useState(false);

  const agreement = retrievalComparison?.modelAgreement;
  const perDoc    = retrievalComparison?.perDoc;

  return (
    <div className="retrieval-selector">
      <div className="retrieval-selector-header" onClick={() => setExpanded(e => !e)}>
        <span className="panel-section-title" style={{ margin: 0 }}>Retrieval Model</span>
        <span className="retrieval-expand-icon">{expanded ? '▲' : '▼'}</span>
      </div>

      {/* Model Tabs */}
      <div className="retrieval-tabs">
        {MODELS.map(m => (
          <button
            key={m.id}
            id={`retrieval-tab-${m.id}`}
            className={`retrieval-tab ${activeModel === m.id ? 'active' : ''}`}
            style={{ '--tab-color': m.color }}
            onClick={() => onModelChange(m.id)}
            title={m.desc}
          >
            {m.label}
          </button>
        ))}
      </div>

      {/* Description */}
      <p className="retrieval-desc">
        {MODELS.find(m => m.id === activeModel)?.desc}
      </p>

      {/* Agreement metrics */}
      {expanded && agreement && (
        <div className="retrieval-agreement">
          <div className="retrieval-agreement-title">Model Agreement (Spearman ρ)</div>
          {[
            { label: 'BM25 vs TF-IDF', val: agreement.bm25_vs_tfidf },
            { label: 'BM25 vs Boolean', val: agreement.bm25_vs_bool },
            { label: 'TF-IDF vs Boolean', val: agreement.tfidf_vs_bool },
          ].map(({ label, val }) => (
            <div key={label} className="retrieval-agreement-row">
              <span className="retrieval-agreement-label">{label}</span>
              <div className="retrieval-bar-track">
                <div
                  className="retrieval-bar-fill"
                  style={{ width: `${Math.max(0, val) * 100}%`, background: val > 0.7 ? '#22c55e' : val > 0.4 ? '#f59e0b' : '#ef4444' }}
                />
              </div>
              <span className="retrieval-agreement-val">{val?.toFixed(2)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
