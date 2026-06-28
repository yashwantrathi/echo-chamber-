import { useEffect, useRef } from 'react';

const SIZE = 180;
const R = 70;
const CX = SIZE / 2;
const CY = SIZE / 2 + 20;
const START_ANGLE = Math.PI;      // 180° (left)
const END_ANGLE   = 2 * Math.PI;  // 360° (right)

function polarToXY(angle, r = R) {
  return {
    x: CX + r * Math.cos(angle),
    y: CY + r * Math.sin(angle),
  };
}

function arcPath(startAngle, endAngle, r = R) {
  const s = polarToXY(startAngle, r);
  const e = polarToXY(endAngle, r);
  const large = endAngle - startAngle > Math.PI ? 1 : 0;
  return `M ${s.x} ${s.y} A ${r} ${r} 0 ${large} 1 ${e.x} ${e.y}`;
}

export default function BiasMeter({ clusters }) {
  const needleRef = useRef(null);

  // Overall sentiment = weighted average across all clusters
  const totalArticles = clusters.reduce((s, c) => s + c.count, 0);
  const weightedSentiment = totalArticles === 0 ? 0 :
    clusters.reduce((s, c) => s + (c.avgSentiment || 0) * c.count, 0) / totalArticles;

  // Map -1..1 to angle range (π to 2π)
  const fraction = (weightedSentiment + 1) / 2;
  const needleAngle = START_ANGLE + fraction * (END_ANGLE - START_ANGLE);
  const needleEnd = polarToXY(needleAngle, R - 10);
  const needleBase1 = polarToXY(needleAngle + Math.PI / 2, 5);
  const needleBase2 = polarToXY(needleAngle - Math.PI / 2, 5);

  const pct = Math.round(fraction * 100);
  const label = weightedSentiment > 0.35 ? 'Mostly Optimistic'
              : weightedSentiment < -0.35 ? 'Mostly Pessimistic'
              : 'Deeply Polarized';
  const valueColor = weightedSentiment > 0.2 ? '#22c55e' : weightedSentiment < -0.2 ? '#ef4444' : '#f59e0b';

  return (
    <div className="bias-meter-container">
      <div className="bias-meter-title">Overall Query Sentiment</div>
      <svg
        className="bias-meter-svg"
        width={SIZE}
        height={SIZE / 2 + 30}
        viewBox={`0 0 ${SIZE} ${SIZE / 2 + 30}`}
        aria-label={`Bias meter: ${label}`}
      >
        {/* Background arc track */}
        <path
          d={arcPath(START_ANGLE, END_ANGLE)}
          fill="none"
          stroke="rgba(255,255,255,0.07)"
          strokeWidth="12"
          strokeLinecap="round"
        />

        {/* Negative zone (red, left) */}
        <path
          d={arcPath(START_ANGLE, START_ANGLE + (END_ANGLE - START_ANGLE) * 0.33)}
          fill="none"
          stroke="rgba(239,68,68,0.35)"
          strokeWidth="12"
          strokeLinecap="round"
        />
        {/* Neutral zone (amber, middle) */}
        <path
          d={arcPath(START_ANGLE + (END_ANGLE - START_ANGLE) * 0.33, START_ANGLE + (END_ANGLE - START_ANGLE) * 0.66)}
          fill="none"
          stroke="rgba(245,158,11,0.35)"
          strokeWidth="12"
          strokeLinecap="round"
        />
        {/* Positive zone (green, right) */}
        <path
          d={arcPath(START_ANGLE + (END_ANGLE - START_ANGLE) * 0.66, END_ANGLE)}
          fill="none"
          stroke="rgba(34,197,94,0.35)"
          strokeWidth="12"
          strokeLinecap="round"
        />

        {/* Active fill arc */}
        <path
          d={arcPath(START_ANGLE, needleAngle)}
          fill="none"
          stroke={valueColor}
          strokeWidth="12"
          strokeLinecap="round"
          style={{ filter: `drop-shadow(0 0 6px ${valueColor})` }}
        />

        {/* Needle */}
        <polygon
          ref={needleRef}
          points={`${needleEnd.x},${needleEnd.y} ${needleBase1.x},${needleBase1.y} ${needleBase2.x},${needleBase2.y}`}
          fill="white"
          opacity="0.9"
          style={{ filter: 'drop-shadow(0 0 4px rgba(255,255,255,0.5))' }}
        />

        {/* Center dot */}
        <circle cx={CX} cy={CY} r="5" fill={valueColor} style={{ filter: `drop-shadow(0 0 6px ${valueColor})` }} />

        {/* Labels */}
        <text x={CX - R - 4} y={CY + 4} fill="rgba(239,68,68,0.7)" fontSize="9" textAnchor="end">Neg</text>
        <text x={CX + R + 4} y={CY + 4} fill="rgba(34,197,94,0.7)" fontSize="9" textAnchor="start">Pos</text>
      </svg>

      <div className="bias-meter-value" style={{ color: valueColor }}>
        {pct}%
      </div>
      <div className="bias-meter-label">{label}</div>
    </div>
  );
}
