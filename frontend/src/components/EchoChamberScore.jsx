import { useEffect, useState } from 'react';

// ── Arc Gauge Math ────────────────────────────────────────────────
// Center: (60, 65), R: 50
// Track: from 225° to 315° going CLOCKWISE through the top (270° sweep)
// In SVG (y-down coords): x = cx + R·cos(θ_math), y = cy - R·sin(θ_math)

const R = 50, CX = 60, CY = 65;

function polarToSVG(mathDeg) {
  const rad = (mathDeg * Math.PI) / 180;
  return {
    x: +(CX + R * Math.cos(rad)).toFixed(2),
    y: +(CY - R * Math.sin(rad)).toFixed(2),
  };
}

// Full track path: 225° → 315° CW (going through top)
// Clockwise in SVG = sweep-flag=1, large-arc-flag=1 (270° > 180°)
const TRACK_START = polarToSVG(225); // (24.64, 100.36) — bottom-left
const TRACK_END   = polarToSVG(315); // (95.36, 100.36) — bottom-right
const TRACK_PATH  = `M ${TRACK_START.x} ${TRACK_START.y} A ${R} ${R} 0 1 1 ${TRACK_END.x} ${TRACK_END.y}`;

function buildFillPath(score) {
  if (score <= 0) return null;
  if (score >= 100) return TRACK_PATH;

  // Going CW from 225° → decreasing math angle by 2.7° per point
  const mathAngle = 225 - 2.7 * score;
  const end = polarToSVG(mathAngle);
  const largeArc = score > 50 ? 1 : 0;
  return `M ${TRACK_START.x} ${TRACK_START.y} A ${R} ${R} 0 ${largeArc} 1 ${end.x} ${end.y}`;
}

function scoreToColor(score) {
  if (score < 30) return '#22c55e';
  if (score < 55) return '#f59e0b';
  if (score < 75) return '#f97316';
  return '#ef4444';
}

function scoreToLabel(score) {
  if (score < 20) return 'Minimal';
  if (score < 40) return 'Low';
  if (score < 60) return 'Moderate';
  if (score < 80) return 'High';
  return 'Extreme';
}

// ── Component ─────────────────────────────────────────────────────
export default function EchoChamberScore({ score = 0, dupCount = 0 }) {
  const [displayed, setDisplayed] = useState(0);

  // Animate score on mount
  useEffect(() => {
    setDisplayed(0);
    const start = performance.now();
    const duration = 1200;
    function tick(now) {
      const t = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - t, 3); // ease-out cubic
      setDisplayed(Math.round(eased * score));
      if (t < 1) requestAnimationFrame(tick);
    }
    const frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [score]);

  const color    = scoreToColor(displayed);
  const label    = scoreToLabel(displayed);
  const fillPath = buildFillPath(displayed);
  const isHigh   = score >= 60;

  return (
    <div className={`echo-score-container ${isHigh ? 'echo-score-high' : ''}`}>
      <div className="panel-section-title">Polarization Index · BM25</div>

      <div className="echo-score-inner">
        <svg
          width="130"
          height="108"
          viewBox="5 30 115 80"
          className="echo-score-svg"
          aria-label={`Echo chamber polarization score: ${score} out of 100`}
        >
          {/* Glow filter */}
          <defs>
            <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="3" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Track */}
          <path
            d={TRACK_PATH}
            fill="none"
            stroke="rgba(255,255,255,0.07)"
            strokeWidth="9"
            strokeLinecap="round"
          />

          {/* Filled arc */}
          {fillPath && (
            <path
              d={fillPath}
              fill="none"
              stroke={color}
              strokeWidth="9"
              strokeLinecap="round"
              filter="url(#glow)"
            />
          )}

          {/* Tick marks at 0%, 50%, 100% */}
          {[225, 90, -45].map((deg, idx) => {
            const inner = polarToSVG(deg);
            const outer = { x: +(CX + (R + 7) * Math.cos(deg * Math.PI / 180)).toFixed(2), y: +(CY - (R + 7) * Math.sin(deg * Math.PI / 180)).toFixed(2) };
            return (
              <line key={idx} x1={inner.x} y1={inner.y} x2={outer.x} y2={outer.y}
                stroke="rgba(255,255,255,0.2)" strokeWidth="1" />
            );
          })}

          {/* Score value */}
          <text x={CX} y={CY + 3}
            textAnchor="middle" fill="white"
            fontSize="22" fontWeight="700"
            fontFamily="Space Grotesk, sans-serif"
          >{displayed}</text>

          <text x={CX} y={CY + 15}
            textAnchor="middle" fill="rgba(255,255,255,0.35)"
            fontSize="7" fontFamily="Inter, sans-serif"
          >/ 100</text>
        </svg>

        <div className="echo-score-label" style={{ color }}>{label} Polarization</div>

        {dupCount > 0 && (
          <div className="echo-dup-badge">
            <span className="dup-dot" />
            {dupCount} syndicated {dupCount === 1 ? 'story' : 'stories'} detected
          </div>
        )}
      </div>

      <p className="echo-score-desc">
        Measures BM25 feature-space separation between narrative clusters.
        Higher = more isolated echo chambers.
      </p>
    </div>
  );
}
