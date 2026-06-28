import { useEffect, useState } from 'react';

const AXES = [
  { key: 'sentiment',   label: 'Sentiment',   angle: -90  },
  { key: 'diversity',   label: 'Diversity',   angle: -18  },
  { key: 'credibility', label: 'Credibility', angle: 54   },
  { key: 'echo',        label: 'Echo Free',   angle: 126  },
  { key: 'bias',        label: 'Neutrality',  angle: 198  },
];

const CX = 110, CY = 110, R = 80;

function polarToXY(angleDeg, r) {
  const rad = (angleDeg - 90) * Math.PI / 180;
  return { x: CX + r * Math.cos(rad), y: CY + r * Math.sin(rad) };
}

function buildPolygonPoints(values, r = R) {
  return AXES.map((ax, i) => {
    const val = Math.max(0, Math.min(1, values[ax.key] ?? 0));
    const { x, y } = polarToXY(ax.angle, val * r);
    return `${x.toFixed(2)},${y.toFixed(2)}`;
  }).join(' ');
}

/**
 * RadarChart — 5-axis spider chart per selected cluster.
 * Axes: Sentiment (normalised), Diversity, Credibility, Echo-Free (inverse), Neutrality (bias-free).
 */
export default function RadarChart({ cluster, nodes, echoScore }) {
  const [displayed, setDisplayed] = useState(null);

  // Compute per-axis values from cluster members
  const clusterNodes = nodes?.filter(n => n.cluster === cluster?.id) || [];

  const rawValues = (() => {
    if (!cluster || !clusterNodes.length) return null;

    const avg = (fn) => clusterNodes.reduce((s, n) => s + (fn(n) || 0), 0) / clusterNodes.length;

    const sentiment   = (avg(n => n.sentiment) + 1) / 2;             // -1..1 → 0..1
    const credibility = avg(n => n.credibility ?? 0.5);               // already 0..1
    const echoFree    = 1 - Math.min(1, (echoScore || 0) / 100);     // invert echo score
    const neutrality  = 1 - Math.abs(avg(n => n.biasScore ?? 0));    // 0 bias = 1
    // Diversity: how spread across sources is the cluster?
    const uniqueSources = new Set(clusterNodes.map(n => n.source)).size;
    const diversity     = Math.min(1, uniqueSources / 5);

    return { sentiment, credibility, echoFree, neutrality, diversity };
  })();

  // Animate on cluster change
  useEffect(() => {
    if (!rawValues) { setDisplayed(null); return; }
    setDisplayed(Object.fromEntries(AXES.map(ax => [ax.key, 0])));
    const start = performance.now();
    const duration = 800;
    const tick = (now) => {
      const t = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplayed(Object.fromEntries(
        AXES.map(ax => [ax.key, eased * rawValues[ax.key]])
      ));
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, [cluster?.id]);

  if (!cluster) return null;

  // Grid rings at 25%, 50%, 75%, 100%
  const rings = [0.25, 0.5, 0.75, 1.0];

  return (
    <div className="radar-container">
      <div className="radar-title">
        <span style={{ color: cluster.color }}>{cluster.emoji}</span> Cluster Profile
      </div>

      <svg width="220" height="220" viewBox="0 0 220 220" className="radar-svg">
        {/* Grid rings */}
        {rings.map(r => (
          <polygon
            key={r}
            points={buildPolygonPoints(Object.fromEntries(AXES.map(ax => [ax.key, r])))}
            fill="none"
            stroke="rgba(255,255,255,0.07)"
            strokeWidth="1"
          />
        ))}

        {/* Axis lines */}
        {AXES.map(ax => {
          const end = polarToXY(ax.angle, R);
          return (
            <line key={ax.key} x1={CX} y1={CY} x2={end.x} y2={end.y}
              stroke="rgba(255,255,255,0.1)" strokeWidth="1" />
          );
        })}

        {/* Filled polygon */}
        {displayed && (
          <polygon
            points={buildPolygonPoints(displayed)}
            fill={cluster.color + '30'}
            stroke={cluster.color}
            strokeWidth="2"
            style={{ filter: `drop-shadow(0 0 8px ${cluster.color}66)` }}
          />
        )}

        {/* Axis dots */}
        {displayed && AXES.map(ax => {
          const val = displayed[ax.key] ?? 0;
          const { x, y } = polarToXY(ax.angle, val * R);
          return (
            <circle key={ax.key} cx={x} cy={y} r="3.5"
              fill={cluster.color}
              style={{ filter: `drop-shadow(0 0 4px ${cluster.color})` }}
            />
          );
        })}

        {/* Axis labels */}
        {AXES.map(ax => {
          const { x, y } = polarToXY(ax.angle, R + 18);
          return (
            <text key={ax.key} x={x} y={y}
              textAnchor="middle" dominantBaseline="middle"
              fill="rgba(255,255,255,0.5)" fontSize="9"
              fontFamily="Inter, sans-serif"
            >
              {ax.label}
            </text>
          );
        })}
      </svg>

      <div className="radar-values">
        {rawValues && AXES.map(ax => (
          <div key={ax.key} className="radar-value-row">
            <span className="radar-value-label">{ax.label}</span>
            <div className="radar-value-bar-track">
              <div className="radar-value-bar-fill"
                style={{ width: `${(rawValues[ax.key] * 100).toFixed(0)}%`, background: cluster.color }} />
            </div>
            <span className="radar-value-num">{(rawValues[ax.key] * 100).toFixed(0)}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}
