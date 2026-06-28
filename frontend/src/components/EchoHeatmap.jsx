import { useMemo } from 'react';

/**
 * Echo Chamber Heatmap
 * Grid: rows = sources, cols = clusters
 * Cell color = echo intensity (intra-cluster density for that source)
 *   Green  → diverse (low intensity)
 *   Yellow → moderate
 *   Red    → strong echo chamber
 */
export default function EchoHeatmap({ nodes, clusters, echoScore }) {
  const { sources, matrix } = useMemo(() => {
    if (!nodes?.length || !clusters?.length) return { sources: [], matrix: [] };

    // Top 8 sources by article count
    const srcCount = {};
    nodes.forEach(n => { srcCount[n.source] = (srcCount[n.source] || 0) + 1; });
    const sources = Object.entries(srcCount)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([s]) => s);

    const activeClusters = clusters.filter(c => c.count > 0);

    // Matrix[source][cluster] = concentration ratio (0–1)
    const matrix = sources.map(src => {
      const srcNodes = nodes.filter(n => n.source === src);
      return activeClusters.map(cl => {
        const inCluster = srcNodes.filter(n => n.cluster === cl.id).length;
        // How concentrated is this source in this cluster?
        const ratio = srcNodes.length > 0 ? inCluster / srcNodes.length : 0;
        return +ratio.toFixed(2);
      });
    });

    return { sources, clusters: activeClusters, matrix };
  }, [nodes, clusters]);

  const activeClusters = clusters?.filter(c => c.count > 0) || [];

  function cellColor(ratio) {
    if (ratio === 0)   return 'rgba(255,255,255,0.03)';
    if (ratio < 0.33)  return 'rgba(34,197,94,0.55)';   // green — diverse
    if (ratio < 0.66)  return 'rgba(245,158,11,0.6)';   // yellow — moderate
    return 'rgba(239,68,68,0.7)';                         // red — echo chamber
  }

  function cellLabel(ratio) {
    if (ratio === 0)   return 'None';
    if (ratio < 0.33)  return 'Diverse';
    if (ratio < 0.66)  return 'Moderate';
    return 'Echo';
  }

  if (!sources.length) return null;

  return (
    <div className="heatmap-container">
      <div className="panel-section-title">Echo Chamber Heatmap</div>
      <p className="heatmap-legend-row">
        <span className="heatmap-legend-item" style={{ color: '#22c55e' }}>● Diverse</span>
        <span className="heatmap-legend-item" style={{ color: '#f59e0b' }}>● Moderate</span>
        <span className="heatmap-legend-item" style={{ color: '#ef4444' }}>● Strong Echo</span>
      </p>

      <div className="heatmap-grid-wrap">
        {/* Column headers (clusters) */}
        <div className="heatmap-grid" style={{ gridTemplateColumns: `100px repeat(${activeClusters.length}, 1fr)` }}>
          <div className="heatmap-corner" />
          {activeClusters.map(cl => (
            <div key={cl.id} className="heatmap-col-header" style={{ color: cl.color }}>
              {cl.emoji}
            </div>
          ))}

          {/* Rows (sources × clusters) */}
          {sources.map((src, si) => (
            <>
              <div key={`src-${si}`} className="heatmap-row-label" title={src}>
                {src.replace('r/', '').slice(0, 12)}
              </div>
              {(matrix[si] || []).map((ratio, ci) => (
                <div
                  key={`cell-${si}-${ci}`}
                  className="heatmap-cell"
                  style={{ background: cellColor(ratio) }}
                  title={`${src} → ${activeClusters[ci]?.label}: ${(ratio * 100).toFixed(0)}% concentration (${cellLabel(ratio)})`}
                >
                  {ratio > 0 && (
                    <span className="heatmap-cell-val">{(ratio * 100).toFixed(0)}%</span>
                  )}
                </div>
              ))}
            </>
          ))}
        </div>
      </div>

      <p className="heatmap-note">
        Each cell shows what % of a source's articles fall in that cluster.
        Red = source is trapped in one narrative.
      </p>
    </div>
  );
}
