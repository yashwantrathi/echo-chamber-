import { useEffect, useRef } from 'react';

const NODES = [
  { id: 'query',   x: 50,  y: 20,  label: 'User Query',        icon: '🔍', color: '#6366f1' },
  { id: 'router',  x: 50,  y: 40,  label: 'Query Router',      icon: '⚡', color: '#8b5cf6' },
  { id: 'nodeA',   x: 20,  y: 65,  label: 'Node A\nNewsAPI',   icon: '📰', color: '#3b82f6' },
  { id: 'nodeB',   x: 50,  y: 65,  label: 'Node B\nReddit',    icon: '🔴', color: '#ef4444' },
  { id: 'nodeC',   x: 80,  y: 65,  label: 'Node C\nFuture',    icon: '🌐', color: '#22c55e' },
  { id: 'agg',     x: 50,  y: 85,  label: 'Aggregator',        icon: '🔀', color: '#f59e0b' },
  { id: 'nlp',     x: 50,  y: 100, label: 'NLP Pipeline',      icon: '🧠', color: '#ec4899' },
];

const EDGES = [
  { from: 'query',  to: 'router', color: '#6366f1' },
  { from: 'router', to: 'nodeA',  color: '#3b82f6' },
  { from: 'router', to: 'nodeB',  color: '#ef4444' },
  { from: 'router', to: 'nodeC',  color: '#22c55e', dashed: true },
  { from: 'nodeA',  to: 'agg',    color: '#3b82f6' },
  { from: 'nodeB',  to: 'agg',    color: '#ef4444' },
  { from: 'nodeC',  to: 'agg',    color: '#22c55e', dashed: true },
  { from: 'agg',    to: 'nlp',    color: '#f59e0b' },
];

const NLP_STEPS = [
  { label: 'Sentiment Analysis',  color: '#6366f1' },
  { label: 'Bias Estimation',     color: '#ec4899' },
  { label: 'BM25 / TF-IDF / Boolean Retrieval', color: '#3b82f6' },
  { label: 'K-Means Clustering',  color: '#22c55e' },
  { label: 'Echo Score',          color: '#f59e0b' },
];

export default function DistributedSearchFlow({ onClose }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    let animFrame;
    let t = 0;

    function pct(node) {
      return { x: (node.x / 100) * W, y: (node.y / 110) * H };
    }

    function drawNode(node) {
      const { x, y } = pct(node);
      ctx.beginPath();
      ctx.arc(x, y, 18, 0, Math.PI * 2);
      ctx.fillStyle = node.color + '22';
      ctx.fill();
      ctx.strokeStyle = node.color;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.font = '13px Inter';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(node.icon, x, y);

      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.font = '9px Inter';
      const lines = node.label.split('\n');
      lines.forEach((line, li) => {
        ctx.fillText(line, x, y + 24 + li * 11);
      });
    }

    function drawEdge(edge, pulse) {
      const from = NODES.find(n => n.id === edge.from);
      const to   = NODES.find(n => n.id === edge.to);
      const p1 = pct(from), p2 = pct(to);

      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y + 18);
      ctx.lineTo(p2.x, p2.y - 18);
      ctx.strokeStyle = edge.color + '44';
      ctx.lineWidth = 1.5;
      if (edge.dashed) { ctx.setLineDash([4, 4]); } else { ctx.setLineDash([]); }
      ctx.stroke();
      ctx.setLineDash([]);

      // Animated pulse dot along the edge
      if (!edge.dashed) {
        const tp = (pulse % 1);
        const px = p1.x + (p2.x - p1.x) * tp;
        const py = (p1.y + 18) + (p2.y - 18 - p1.y - 18) * tp;
        ctx.beginPath();
        ctx.arc(px, py, 4, 0, Math.PI * 2);
        ctx.fillStyle = edge.color;
        ctx.fill();
      }
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      t += 0.008;

      EDGES.forEach((edge, i) => drawEdge(edge, t + i * 0.15));
      NODES.forEach(drawNode);

      animFrame = requestAnimationFrame(draw);
    }

    draw();
    return () => cancelAnimationFrame(animFrame);
  }, []);

  return (
    <div className="dist-modal-overlay" onClick={onClose}>
      <div className="dist-modal" onClick={e => e.stopPropagation()}>
        <div className="dist-modal-header">
          <h2 className="dist-modal-title">⚡ Distributed Search Architecture</h2>
          <button className="dist-modal-close" onClick={onClose} id="dist-close-btn">✕</button>
        </div>

        <div className="dist-modal-body">
          <canvas ref={canvasRef} width={420} height={340} className="dist-canvas" />

          <div className="dist-pipeline">
            <div className="dist-pipeline-title">🧠 NLP Pipeline Steps</div>
            {NLP_STEPS.map((step, i) => (
              <div key={i} className="dist-pipeline-step" style={{ '--step-color': step.color }}>
                <span className="dist-pipeline-num">{i + 1}</span>
                <span className="dist-pipeline-label">{step.label}</span>
              </div>
            ))}
          </div>
        </div>

        <p className="dist-modal-note">
          Node C (Future) represents extensible sources — e.g. RSS feeds, APIs, or custom crawlers.
          Dashed lines indicate planned/simulated connections.
        </p>
      </div>
    </div>
  );
}
