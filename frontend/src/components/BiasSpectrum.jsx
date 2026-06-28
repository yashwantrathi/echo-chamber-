/**
 * BiasSpectrum — horizontal Left→Center→Right spectrum with per-source dots.
 * biasData: { avgBias, leftCount, centerCount, rightCount, distribution[] }
 */
export default function BiasSpectrum({ biasData }) {
  if (!biasData?.distribution?.length) return null;

  const { avgBias, leftCount, centerCount, rightCount, distribution } = biasData;

  // Convert biasScore [-1, +1] → percentage [0%, 100%] along bar
  const toPercent = (score) => ((score + 1) / 2 * 100).toFixed(1);

  const total = leftCount + centerCount + rightCount || 1;

  const avgLabel = avgBias < -0.15 ? 'Left-leaning'
                 : avgBias >  0.15 ? 'Right-leaning'
                 : 'Centrist / Balanced';

  const avgColor = avgBias < -0.15 ? '#3b82f6'
                 : avgBias >  0.15 ? '#ef4444'
                 : '#22c55e';

  return (
    <div className="bias-spectrum-container">
      <div className="panel-section-title">Ideological Bias Spectrum</div>

      {/* Summary counts */}
      <div className="bias-spectrum-counts">
        <div className="bias-count-item" style={{ color: '#3b82f6' }}>
          <span className="bias-count-num">{leftCount}</span>
          <span className="bias-count-label">Left</span>
        </div>
        <div className="bias-count-item" style={{ color: '#22c55e' }}>
          <span className="bias-count-num">{centerCount}</span>
          <span className="bias-count-label">Center</span>
        </div>
        <div className="bias-count-item" style={{ color: '#ef4444' }}>
          <span className="bias-count-num">{rightCount}</span>
          <span className="bias-count-label">Right</span>
        </div>
      </div>

      {/* Spectrum bar */}
      <div className="bias-spectrum-bar-wrap">
        <div className="bias-spectrum-bar">
          {/* Gradient fill */}
          <div className="bias-spectrum-gradient" />

          {/* Zone labels */}
          <span className="bias-zone-label bias-zone-left">◀ Left</span>
          <span className="bias-zone-label bias-zone-center">Center</span>
          <span className="bias-zone-label bias-zone-right">Right ▶</span>

          {/* Source dots */}
          {distribution.map((item, i) => (
            <div
              key={item.id || i}
              className="bias-dot"
              style={{
                left: `${toPercent(item.biasScore)}%`,
                background: item.color || '#6366f1',
                opacity: 0.6 + (item.biasConfidence || 0.4) * 0.4,
              }}
              title={`${item.source}: ${item.leaning} (score: ${item.biasScore?.toFixed(2)}, confidence: ${(item.biasConfidence * 100)?.toFixed(0)}%)`}
            />
          ))}

          {/* Average marker */}
          <div
            className="bias-avg-marker"
            style={{ left: `${toPercent(avgBias)}%`, background: avgColor }}
            title={`Average bias: ${avgBias.toFixed(2)} (${avgLabel})`}
          >
            <div className="bias-avg-line" style={{ background: avgColor }} />
            <span className="bias-avg-label" style={{ color: avgColor }}>avg</span>
          </div>
        </div>
      </div>

      {/* Overall assessment */}
      <div className="bias-assessment" style={{ color: avgColor }}>
        {avgLabel}
        <span className="bias-score-badge">
          Score: {avgBias > 0 ? '+' : ''}{avgBias.toFixed(2)}
        </span>
      </div>

      <p className="bias-note">
        Dot opacity reflects confidence. Hover dots for source details.
        Based on keyword signals + source baseline ratings.
      </p>
    </div>
  );
}
