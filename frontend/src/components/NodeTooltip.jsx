export default function NodeTooltip({ node, position, duplicateIds = new Set() }) {
  if (!node || !position) return null;

  const sentimentPct = Math.round(((node.sentiment + 1) / 2) * 100);
  const isPositive = node.sentiment >= 0;
  const sentimentColor = node.sentiment > 0.3 ? '#22c55e' : node.sentiment < -0.3 ? '#ef4444' : '#f59e0b';
  const isDuplicate = duplicateIds.has(node.id);

  // Smart positioning to avoid going off screen
  const left = Math.min(position.x + 16, window.innerWidth - 320);
  const top = Math.min(position.y - 20, window.innerHeight - 260);

  return (
    <div
      className="node-tooltip"
      style={{ left, top }}
      role="tooltip"
    >
      <div className="tooltip-source">
        <span className="tooltip-source-dot" style={{ background: node.color }} />
        <span style={{ color: node.color }}>{node.source}</span>
        <span style={{ color: 'var(--text-muted)', marginLeft: 'auto' }}>{node.type === 'reddit' ? '🔴 Reddit' : '📰 News'}</span>
      </div>

      <div className="tooltip-title">{node.title}</div>

      {node.description && (
        <div className="tooltip-desc">{node.description}</div>
      )}

      <div className="tooltip-footer" style={{ flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
        {node.bm25Score > 0 && (
          <span className="bm25-badge" style={{ background: 'rgba(99,102,241,0.2)', border: '1px solid rgba(99,102,241,0.3)', color: '#a5b4fc' }}>
            BM25 {node.bm25Score}
          </span>
        )}
        {isDuplicate && (
          <span className="syndicated-badge">
            📡 Syndicated
          </span>
        )}
      </div>

      <div className="tooltip-footer">
        <span
          className="tooltip-sentiment"
          style={{
            color: sentimentColor,
            borderColor: sentimentColor + '55',
            background: sentimentColor + '15',
          }}
        >
          {isPositive ? '↑' : '↓'} {sentimentPct}% {isPositive ? 'Positive' : 'Negative'}
        </span>
        <span className="tooltip-cluster">{node.clusterLabel}</span>
      </div>
    </div>
  );
}

