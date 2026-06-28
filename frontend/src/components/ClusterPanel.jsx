function sentimentToWidth(score) {
  return Math.round(((score + 1) / 2) * 100);
}

export default function ClusterPanel({ clusters, nodes, activeCluster, onClusterClick, duplicateIds = new Set() }) {
  // Group nodes by source for the heatmap
  const sourceMap = {};
  nodes.forEach(n => {
    if (!sourceMap[n.source]) sourceMap[n.source] = { count: 0, cluster: n.cluster, color: n.color };
    sourceMap[n.source].count++;
  });
  const topSources = Object.entries(sourceMap)
    .sort(([, a], [, b]) => b.count - a.count)
    .slice(0, 9);

  const activeClusters = clusters.filter(c => c.count > 0);

  return (
    <>
      {/* Cluster Cards */}
      <div>
        <div className="panel-section-title">Echo Chambers Detected</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {activeClusters.map(cluster => (
            <div
              key={cluster.id}
              id={`cluster-card-${cluster.id}`}
              className={`cluster-card ${activeCluster === cluster.id ? 'active' : ''}`}
              style={{ '--card-color': cluster.color }}
              onClick={() => onClusterClick(activeCluster === cluster.id ? null : cluster.id)}
              role="button"
              tabIndex={0}
              aria-pressed={activeCluster === cluster.id}
              onKeyDown={e => e.key === 'Enter' && onClusterClick(activeCluster === cluster.id ? null : cluster.id)}
            >
              <div className="cluster-card-header">
                <div className="cluster-card-label">
                  <span className="cluster-dot" style={{ background: cluster.color }} />
                  <span>{cluster.emoji} {cluster.label}</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  {cluster.avgBm25 > 0 && (
                    <span className="bm25-chip" title="Average BM25 relevance score for this cluster">
                      BM25 {cluster.avgBm25}
                    </span>
                  )}
                  <span className="cluster-count">{cluster.count} articles</span>
                </div>
              </div>

              <div className="cluster-card-desc">
                {cluster.description}
              </div>

              {/* Sentiment bar */}
              <div className="sentiment-bar-wrap">
                <span className="sentiment-bar-label" style={{ color: 'var(--text-muted)', fontSize: 9 }}>
                  {cluster.avgSentiment > 0 ? '+' : ''}{cluster.avgSentiment?.toFixed(2)}
                </span>
                <div className="sentiment-bar-track">
                  <div
                    className="sentiment-bar-fill"
                    style={{
                      width: `${sentimentToWidth(cluster.avgSentiment || 0)}%`,
                      background: cluster.color,
                    }}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Source Heatmap */}
      {topSources.length > 0 && (
        <div>
          <div className="panel-section-title">Source Heatmap</div>
          <div className="source-heatmap">
            {topSources.map(([src, data]) => (
              <div key={src} className="source-cell" title={`${src}: ${data.count} article(s)`}>
                <div
                  className="source-cell-bar"
                  style={{ background: data.color, opacity: 0.5 + data.count * 0.1 }}
                />
                <span className="source-cell-name">{src.replace('r/', '')}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Articles in active cluster — sorted by BM25 */}
      {activeCluster !== null && (
        <div className="animate-in">
          <div className="panel-section-title">
            {clusters.find(c => c.id === activeCluster)?.emoji} Articles in this chamber
          </div>
          <div className="article-list">
            {nodes
              .filter(n => n.cluster === activeCluster)
              .sort((a, b) => (b.bm25Score || 0) - (a.bm25Score || 0))
              .slice(0, 8)
              .map(n => (
                <a
                  key={n.id}
                  href={n.url === '#' ? undefined : n.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="article-item"
                  id={`article-${n.id}`}
                  style={{ borderLeftColor: n.color, borderLeftWidth: 2 }}
                >
                  <div className="article-item-title">{n.title}</div>
                  <div className="article-item-meta">
                    <span className="article-item-source">{n.source}</span>
                    <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 3 }}>
                      {n.bm25Score > 0 && (
                        <span className="bm25-badge" title="BM25 relevance score vs. search query">
                          BM25 {n.bm25Score}
                        </span>
                      )}
                      {duplicateIds.has(n.id) && (
                        <span className="syndicated-badge" title="Similar story detected across multiple sources">
                          📡 Syndicated
                        </span>
                      )}
                    </div>
                  </div>
                </a>
              ))}
          </div>
        </div>
      )}
    </>
  );
}
