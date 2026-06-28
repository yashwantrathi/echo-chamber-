/**
 * Evaluation Dashboard (v2)
 * Shows Precision, Recall, F1, MAP, NDCG per retrieval model.
 * NEW: 🤖 Auto-Evaluate button (LLM-as-Judge, no clicks needed)
 * NEW: 📄 Export Report button (jsPDF + html2canvas snapshot)
 */
import { useState } from 'react';

function MetricBar({ label, value, color = '#6366f1' }) {
  const pct = Math.round((value ?? 0) * 100);
  return (
    <div className="eval-metric-row">
      <span className="eval-metric-label">{label}</span>
      <div className="eval-metric-track">
        <div
          className="eval-metric-fill"
          style={{ width: `${pct}%`, background: color }}
        />
      </div>
      <span className="eval-metric-val">{(value ?? 0).toFixed(3)}</span>
    </div>
  );
}

function ModelBlock({ name, metrics, color }) {
  if (!metrics) return null;
  return (
    <div className="eval-model-block" style={{ '--model-color': color }}>
      <div className="eval-model-name" style={{ color }}>{name}</div>
      <MetricBar label="Precision" value={metrics.precision} color={color} />
      <MetricBar label="Recall"    value={metrics.recall}    color={color} />
      <MetricBar label="F1 Score"  value={metrics.f1}        color={color} />
      <MetricBar label="MAP"       value={metrics.map}       color={color} />
      <MetricBar label="NDCG"      value={metrics.ndcg}      color={color} />
    </div>
  );
}

export default function EvaluationDashboard({
  metrics, feedbackCount, isSubmitting, onSubmit, perDocScores, query,
  onAutoEvaluateComplete,
}) {
  const [isAutoEval, setIsAutoEval]     = useState(false);
  const [autoMethod, setAutoMethod]     = useState(null);
  const [isExporting, setIsExporting]   = useState(false);

  const hasMetrics  = metrics?.modelComparison;
  const isLocked    = feedbackCount === 0 && !hasMetrics;
  const needsSubmit = feedbackCount > 0 && !hasMetrics;

  // ── Auto-Evaluate via LLM-as-Judge ───────────────────────────────
  async function handleAutoEvaluate() {
    if (!perDocScores?.length || !query) return;
    setIsAutoEval(true);
    try {
      const resp = await fetch('http://localhost:3001/api/auto-evaluate', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ query, perDocScores }),
      });
      const data = await resp.json();
      if (data.error) throw new Error(data.error);
      setAutoMethod(data.method);
      onAutoEvaluateComplete?.(data);
    } catch (err) {
      console.error('Auto-evaluate failed:', err.message);
    } finally {
      setIsAutoEval(false);
    }
  }

  // ── Export Report as PDF ─────────────────────────────────────────
  async function handleExport() {
    setIsExporting(true);
    try {
      const [{ default: jsPDF }, { default: html2canvas }] = await Promise.all([
        import('jspdf'),
        import('html2canvas'),
      ]);

      const el = document.getElementById('side-panel');
      if (!el) throw new Error('Panel element not found');

      const canvas = await html2canvas(el, {
        backgroundColor: '#0f172a',
        scale: 1.5,
        useCORS: true,
        logging: false,
      });

      const imgData = canvas.toDataURL('image/png');
      const pdf     = new jsPDF({ orientation: 'portrait', unit: 'px', format: 'a4' });
      const pdfW    = pdf.internal.pageSize.getWidth();
      const pdfH    = (canvas.height / canvas.width) * pdfW;

      pdf.setFillColor(15, 23, 42);
      pdf.rect(0, 0, pdfW, pdfH, 'F');

      // Title page header
      pdf.setTextColor(129, 140, 248);
      pdf.setFontSize(18);
      pdf.text('Echo Chamber — Evaluation Report', 20, 30);
      pdf.setFontSize(10);
      pdf.setTextColor(148, 163, 184);
      pdf.text(`Query: "${query || ''}"  |  Generated: ${new Date().toLocaleString()}`, 20, 44);
      pdf.text(`Auto-Evaluation Method: ${autoMethod || 'User Feedback'}`, 20, 56);

      // Panel snapshot
      pdf.addImage(imgData, 'PNG', 0, 65, pdfW, pdfH - 65);

      pdf.save(`echo-chamber-report-${Date.now()}.pdf`);
    } catch (err) {
      console.error('Export failed:', err.message);
      alert('Export failed: ' + err.message);
    } finally {
      setIsExporting(false);
    }
  }

  return (
    <div className="eval-dashboard">
      <div className="panel-section-title">Retrieval Evaluation Dashboard</div>

      {/* Auto-Evaluate Button — always visible if perDocScores exist */}
      {perDocScores?.length > 0 && (
        <div className="eval-auto-row">
          <button
            className="eval-auto-btn"
            onClick={handleAutoEvaluate}
            disabled={isAutoEval || isSubmitting}
            id="eval-auto-btn"
            title="Uses an AI cross-encoder to automatically score document relevance — no 👍 clicks needed!"
          >
            {isAutoEval ? '⏳ AI Evaluating…' : '🤖 Auto-Evaluate'}
          </button>
          {autoMethod && (
            <span className="eval-auto-badge">
              ✅ {autoMethod === 'cross-encoder' ? 'AI Cross-Encoder' : 'BM25 Fallback'}
            </span>
          )}
        </div>
      )}

      {isLocked && !perDocScores?.length && (
        <div className="eval-locked">
          <div className="eval-locked-icon">🔒</div>
          <p className="eval-locked-text">
            Run a search first to unlock evaluation metrics.
          </p>
        </div>
      )}

      {isLocked && perDocScores?.length > 0 && (
        <div className="eval-locked">
          <div className="eval-locked-icon">💡</div>
          <p className="eval-locked-text">
            Click <strong>🤖 Auto-Evaluate</strong> above for instant AI metrics,
            or mark articles as <strong>Relevant</strong> using 👍 in the Split-Reality view.
          </p>
        </div>
      )}

      {needsSubmit && (
        <div className="eval-submit-wrap">
          <p className="eval-submit-hint">
            {feedbackCount} feedback mark{feedbackCount > 1 ? 's' : ''} recorded.
            Click below to compute metrics.
          </p>
          <button
            className="eval-submit-btn"
            onClick={() => onSubmit(perDocScores)}
            disabled={isSubmitting}
            id="eval-submit-btn"
          >
            {isSubmitting ? '⏳ Computing…' : '📊 Compute Metrics'}
          </button>
        </div>
      )}

      {hasMetrics && (
        <div className="eval-results">
          <div className="eval-overall">
            <div className="eval-overall-title">Overall (BM25 ranking)</div>
            <div className="eval-overall-grid">
              {[
                { label: 'Precision', val: metrics.overallMetrics?.precision },
                { label: 'Recall',    val: metrics.overallMetrics?.recall    },
                { label: 'F1',        val: metrics.overallMetrics?.f1        },
                { label: 'MAP',       val: metrics.overallMetrics?.map       },
                { label: 'NDCG',      val: metrics.overallMetrics?.ndcg      },
              ].map(({ label, val }) => (
                <div key={label} className="eval-stat-card">
                  <div className="eval-stat-val">{(val ?? 0).toFixed(3)}</div>
                  <div className="eval-stat-label">{label}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="eval-model-comparison">
            <div className="eval-comparison-title">Model Comparison</div>
            <ModelBlock name="BM25"    metrics={metrics.modelComparison?.bm25}  color="#6366f1" />
            <ModelBlock name="TF-IDF"  metrics={metrics.modelComparison?.tfidf} color="#3b82f6" />
            <ModelBlock name="Boolean" metrics={metrics.modelComparison?.bool}  color="#22c55e" />
          </div>

          <div className="eval-action-row">
            <button
              className="eval-resubmit-btn"
              onClick={() => onSubmit(perDocScores)}
              disabled={isSubmitting}
            >
              ↻ Recompute
            </button>

            <button
              className="eval-export-btn"
              onClick={handleExport}
              disabled={isExporting}
              id="eval-export-btn"
              title="Download a PDF report of the evaluation results"
            >
              {isExporting ? '⏳ Exporting…' : '📄 Export Report'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
