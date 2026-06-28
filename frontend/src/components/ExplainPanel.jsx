import { useState, useEffect } from 'react';

/**
 * ExplainPanel
 * Slide-in drawer that shows per-document explainability:
 *  - BM25 / TF-IDF / Boolean scores
 *  - AI bias labels + confidence
 *  - Detected keyword signals highlighted
 *  - Cluster assignment + narrative category
 */
export default function ExplainPanel({ docId, onClose }) {
  const [data, setData]     = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError]   = useState(null);

  useEffect(() => {
    if (!docId) return;
    setLoading(true);
    setError(null);
    setData(null);

    fetch(`http://localhost:3001/api/explain/${encodeURIComponent(docId)}`)
      .then(r => r.json())
      .then(d => {
        if (d.error) setError(d.error);
        else setData(d);
      })
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  }, [docId]);

  if (!docId) return null;

  const biasColor = (score) => {
    if (score < -0.15) return '#3b82f6';
    if (score > 0.15)  return '#ef4444';
    return '#94a3b8';
  };

  const Signal = ({ label, type }) => {
    const colors = { left: '#3b82f6', right: '#ef4444', center: '#22c55e' };
    return (
      <span
        className="signal-chip"
        style={{ background: (colors[type] || '#6366f1') + '22', color: colors[type] || '#6366f1', borderColor: (colors[type] || '#6366f1') + '55' }}
      >
        {label}
      </span>
    );
  };

  return (
    <div className="explain-overlay" onClick={onClose}>
      <div className="explain-panel" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="explain-header">
          <span className="explain-title">🔍 Why this article?</span>
          <button className="explain-close" onClick={onClose} id="explain-close-btn">✕</button>
        </div>

        <div className="explain-body">
          {loading && (
            <div className="explain-loading">
              <div className="explain-spinner" />
              <span>Fetching explainability data…</span>
            </div>
          )}

          {error && (
            <div className="explain-error">⚠️ {error}</div>
          )}

          {data && (
            <>
              {/* Article Title */}
              <div className="explain-article-title">{data.title}</div>
              <div className="explain-source">📰 {data.source}</div>

              {/* Retrieval Scores */}
              <div className="explain-section">
                <div className="explain-section-label">📊 Retrieval Scores</div>
                {[
                  { name: 'BM25',    val: data.retrieval.bm25Score,  color: '#6366f1' },
                  { name: 'TF-IDF',  val: data.retrieval.tfidfScore, color: '#3b82f6' },
                  { name: 'Boolean', val: data.retrieval.boolScore,  color: '#22c55e' },
                ].map(m => (
                  <div key={m.name} className="explain-score-row">
                    <span className="explain-score-name">{m.name}</span>
                    <div className="explain-score-bar-track">
                      <div
                        className="explain-score-bar-fill"
                        style={{
                          width:      `${Math.min(100, m.val * 100)}%`,
                          background: m.color,
                        }}
                      />
                    </div>
                    <span className="explain-score-val">{m.val.toFixed(3)}</span>
                  </div>
                ))}
              </div>

              {/* Bias */}
              <div className="explain-section">
                <div className="explain-section-label">⚖️ Bias Analysis</div>
                <div className="explain-bias-row">
                  <div
                    className="explain-bias-badge"
                    style={{ background: biasColor(data.bias.biasScore) + '22', color: biasColor(data.bias.biasScore), borderColor: biasColor(data.bias.biasScore) + '55' }}
                  >
                    {data.bias.leaning?.toUpperCase()} ({data.bias.biasScore > 0 ? '+' : ''}{data.bias.biasScore})
                  </div>
                  <span className="explain-bias-method">
                    via {data.bias.method === 'ai' ? '🤖 AI Zero-Shot' : '📖 Keywords'}
                  </span>
                  <span className="explain-bias-conf">
                    Confidence: {(data.bias.biasConfidence * 100).toFixed(0)}%
                  </span>
                </div>

                {/* AI label breakdown */}
                {data.bias.aiLabels && (
                  <div className="explain-ai-labels">
                    {data.bias.aiLabels.map((lbl, i) => (
                      <div key={lbl} className="explain-ai-label-row">
                        <span>{lbl}</span>
                        <div className="explain-ai-label-bar-track">
                          <div
                            className="explain-ai-label-bar"
                            style={{ width: `${(data.bias.aiScores[i] * 100).toFixed(0)}%` }}
                          />
                        </div>
                        <span>{(data.bias.aiScores[i] * 100).toFixed(0)}%</span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Detected keyword signals */}
                {data.bias.detectedSignals && (
                  <div className="explain-signals">
                    {data.bias.detectedSignals.left.length > 0 && (
                      <div className="signal-group">
                        <span className="signal-group-label" style={{ color: '#3b82f6' }}>Left signals:</span>
                        {data.bias.detectedSignals.left.map(s => <Signal key={s} label={s} type="left" />)}
                      </div>
                    )}
                    {data.bias.detectedSignals.right.length > 0 && (
                      <div className="signal-group">
                        <span className="signal-group-label" style={{ color: '#ef4444' }}>Right signals:</span>
                        {data.bias.detectedSignals.right.map(s => <Signal key={s} label={s} type="right" />)}
                      </div>
                    )}
                    {data.bias.detectedSignals.center.length > 0 && (
                      <div className="signal-group">
                        <span className="signal-group-label" style={{ color: '#22c55e' }}>Center signals:</span>
                        {data.bias.detectedSignals.center.map(s => <Signal key={s} label={s} type="center" />)}
                      </div>
                    )}
                    {data.bias.detectedSignals.left.length === 0 &&
                     data.bias.detectedSignals.right.length === 0 &&
                     data.bias.detectedSignals.center.length === 0 && (
                      <span className="explain-no-signals">No strong keyword signals detected — leaning from source baseline only.</span>
                    )}
                  </div>
                )}
              </div>

              {/* Cluster context */}
              <div className="explain-section">
                <div className="explain-section-label">🗂️ Cluster Assignment</div>
                <div className="explain-cluster-info">
                  <span className="explain-cluster-label">{data.cluster.label}</span>
                  <span className={`explain-narrative-badge narrative-${data.cluster.narrativeCategory}`}>
                    {data.cluster.narrativeCategory}
                  </span>
                </div>
              </div>

              {/* Link */}
              {data.url && (
                <a
                  href={data.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="explain-link"
                  id={`explain-open-${data.id}`}
                >
                  Open article ↗
                </a>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
