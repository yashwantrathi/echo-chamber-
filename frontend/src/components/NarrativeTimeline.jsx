import { useMemo } from 'react';

/**
 * NarrativeTimeline — SVG timeline showing article volume per cluster over time.
 * X-axis = date buckets, Y-axis = article count, each cluster = colored band.
 */
export default function NarrativeTimeline({ clusters }) {
  const { allDates, series, maxCount } = useMemo(() => {
    if (!clusters?.length) return { allDates: [], series: [], maxCount: 1 };

    // Collect all unique dates across all clusters
    const dateSet = new Set();
    clusters.forEach(cl => {
      (cl.timeline || []).forEach(pt => dateSet.add(pt.date));
    });
    const allDates = [...dateSet].sort();

    if (!allDates.length) return { allDates: [], series: [], maxCount: 1 };

    // Build series per cluster
    const series = clusters
      .filter(cl => cl.count > 0)
      .map(cl => {
        const dateMap = {};
        (cl.timeline || []).forEach(pt => { dateMap[pt.date] = pt.count; });
        return {
          id: cl.id,
          label: cl.label,
          color: cl.color,
          emoji: cl.emoji,
          counts: allDates.map(d => dateMap[d] || 0),
        };
      });

    const maxCount = Math.max(1, ...series.flatMap(s => s.counts));

    return { allDates, series, maxCount };
  }, [clusters]);

  if (!allDates.length) {
    return (
      <div className="timeline-wrap">
        <div className="panel-section-title">Narrative Timeline</div>
        <p className="timeline-empty">No date data available. Timeline requires live API mode.</p>
      </div>
    );
  }

  const W = 580, H = 220;
  const PAD = { top: 20, right: 20, bottom: 50, left: 40 };
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;

  const xStep  = allDates.length > 1 ? plotW / (allDates.length - 1) : plotW;
  const yScale = (count) => plotH - (count / maxCount) * plotH;

  function makePath(counts) {
    return counts.map((c, i) => {
      const x = PAD.left + i * xStep;
      const y = PAD.top + yScale(c);
      return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    }).join(' ');
  }

  function makeArea(counts) {
    const top  = makePath(counts);
    const lastX = PAD.left + (counts.length - 1) * xStep;
    const baseY = PAD.top + plotH;
    return `${top} L ${lastX.toFixed(1)} ${baseY} L ${PAD.left} ${baseY} Z`;
  }

  // Show only first/last/mid date labels
  const labelIndices = allDates.length <= 6
    ? allDates.map((_, i) => i)
    : [0, Math.floor(allDates.length / 2), allDates.length - 1];

  return (
    <div className="timeline-wrap">
      <div className="timeline-header">
        <div className="timeline-title">Narrative Timeline</div>
        <div className="timeline-legend">
          {series.map(s => (
            <span key={s.id} className="timeline-legend-item">
              <span className="timeline-legend-dot" style={{ background: s.color }} />
              {s.emoji} {s.label.replace('Topic: ', '').slice(0, 18)}
            </span>
          ))}
        </div>
      </div>

      <div className="timeline-svg-wrap">
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} className="timeline-svg">
          {/* Grid lines */}
          {[0, 0.25, 0.5, 0.75, 1].map(t => {
            const y = PAD.top + plotH * (1 - t);
            return (
              <g key={t}>
                <line x1={PAD.left} y1={y} x2={PAD.left + plotW} y2={y}
                  stroke="rgba(255,255,255,0.05)" strokeWidth="1" />
                <text x={PAD.left - 6} y={y + 4} textAnchor="end"
                  fill="rgba(255,255,255,0.25)" fontSize="9">
                  {Math.round(maxCount * t)}
                </text>
              </g>
            );
          })}

          {/* Area fills */}
          {series.map(s => (
            <path
              key={`area-${s.id}`}
              d={makeArea(s.counts)}
              fill={s.color}
              fillOpacity="0.08"
            />
          ))}

          {/* Lines */}
          {series.map(s => (
            <path
              key={`line-${s.id}`}
              d={makePath(s.counts)}
              fill="none"
              stroke={s.color}
              strokeWidth="2"
              strokeLinejoin="round"
              strokeLinecap="round"
              style={{ filter: `drop-shadow(0 0 4px ${s.color}66)` }}
            />
          ))}

          {/* Dots */}
          {series.map(s =>
            s.counts.map((c, i) => c > 0 ? (
              <circle
                key={`dot-${s.id}-${i}`}
                cx={PAD.left + i * xStep}
                cy={PAD.top + yScale(c)}
                r="3.5"
                fill={s.color}
                style={{ filter: `drop-shadow(0 0 3px ${s.color})` }}
              >
                <title>{`${allDates[i]}: ${c} article(s) — ${s.label}`}</title>
              </circle>
            ) : null)
          )}

          {/* X-axis date labels */}
          {labelIndices.map(i => (
            <text
              key={`date-${i}`}
              x={PAD.left + i * xStep}
              y={H - 8}
              textAnchor="middle"
              fill="rgba(255,255,255,0.3)"
              fontSize="9"
            >
              {allDates[i]}
            </text>
          ))}

          {/* Axes */}
          <line x1={PAD.left} y1={PAD.top} x2={PAD.left} y2={PAD.top + plotH}
            stroke="rgba(255,255,255,0.1)" strokeWidth="1" />
          <line x1={PAD.left} y1={PAD.top + plotH} x2={PAD.left + plotW} y2={PAD.top + plotH}
            stroke="rgba(255,255,255,0.1)" strokeWidth="1" />
        </svg>
      </div>
    </div>
  );
}
