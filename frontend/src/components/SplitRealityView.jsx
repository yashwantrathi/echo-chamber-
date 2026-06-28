import { useMemo } from 'react';
import RelevanceFeedback from './RelevanceFeedback';

const COLUMNS = [
  {
    key: 'supporting',
    label: 'Supporting Narrative',
    icon: '✅',
    color: '#22c55e',
    bg: 'rgba(34,197,94,0.06)',
    border: 'rgba(34,197,94,0.25)',
    desc: 'Sources affirming the topic positively',
  },
  {
    key: 'neutral',
    label: 'Neutral / Analytical',
    icon: '⚖️',
    color: '#3b82f6',
    bg: 'rgba(59,130,246,0.06)',
    border: 'rgba(59,130,246,0.25)',
    desc: 'Balanced or research-based coverage',
  },
  {
    key: 'opposing',
    label: 'Opposing Narrative',
    icon: '⚠️',
    color: '#ef4444',
    bg: 'rgba(239,68,68,0.06)',
    border: 'rgba(239,68,68,0.25)',
    desc: 'Critical, skeptical, or contrary views',
  },
];

function CredibilityDot({ score }) {
  const color = score >= 0.8 ? '#22c55e' : score >= 0.5 ? '#f59e0b' : '#ef4444';
  const label = score >= 0.8 ? 'High' : score >= 0.5 ? 'Medium' : 'Low';
  return (
    <span className="credibility-dot" style={{ background: color }} title={`Credibility: ${label} (${(score * 100).toFixed(0)}%)`} />
  );
}

function ArticleCard({ node, relevantIds, irrelevantIds, onMarkRelevant, onMarkIrrelevant, activeModel }) {
  const score = activeModel === 'bool' ? node.boolScore
              : activeModel === 'tfidf' ? node.tfidfScore
              : node.bm25Score;

  return (
    <a
      href={node.url === '#' ? undefined : node.url}
      target="_blank"
      rel="noopener noreferrer"
      className="split-article-card"
      id={`split-article-${node.id}`}
    >
      <div className="split-card-top">
        <div className="split-card-meta">
          <CredibilityDot score={node.credibility ?? 0.5} />
          <span className="split-card-source">{node.source}</span>
          {score > 0 && (
            <span className="split-card-score" title={`${activeModel?.toUpperCase()} score`}>
              {activeModel?.toUpperCase()} {score}
            </span>
          )}
        </div>
        <RelevanceFeedback
          nodeId={node.id}
          relevantIds={relevantIds}
          irrelevantIds={irrelevantIds}
          onMarkRelevant={onMarkRelevant}
          onMarkIrrelevant={onMarkIrrelevant}
        />
      </div>
      <div className="split-card-title">{node.title}</div>
      {node.description && (
        <div className="split-card-desc">{node.description.slice(0, 120)}…</div>
      )}
    </a>
  );
}

export default function SplitRealityView({ narrativeSplit, relevantIds, irrelevantIds, onMarkRelevant, onMarkIrrelevant, activeModel = 'bm25', persona = null }) {
  if (!narrativeSplit) return null;

  // Re-sort docs within each column based on persona
  function sortByPersona(docs) {
    if (!docs?.length) return docs || [];
    if (persona === 'progressive')  return [...docs].sort((a, b) => (a.biasScore || 0) - (b.biasScore || 0));
    if (persona === 'conservative') return [...docs].sort((a, b) => (b.biasScore || 0) - (a.biasScore || 0));
    return docs;
  }

  return (
    <div className="split-reality-wrap">
      <div className="split-reality-header">
        <h2 className="split-reality-title">Split-Reality View</h2>
        <p className="split-reality-subtitle">
          How different sources frame the same topic — categorized by narrative stance.
        </p>
        {persona && (
          <div className="persona-view-banner" style={{
            marginTop: 8,
            padding: '6px 14px',
            borderRadius: 8,
            background: persona === 'conservative' ? 'rgba(239,68,68,0.12)' : persona === 'progressive' ? 'rgba(59,130,246,0.12)' : 'rgba(148,163,184,0.1)',
            border: `1px solid ${persona === 'conservative' ? 'rgba(239,68,68,0.3)' : persona === 'progressive' ? 'rgba(59,130,246,0.3)' : 'rgba(148,163,184,0.2)'}`,
            color: persona === 'conservative' ? '#fca5a5' : persona === 'progressive' ? '#93c5fd' : '#cbd5e1',
            fontSize: 12, fontWeight: 600,
          }}>
            {persona === 'conservative' ? '🔴' : persona === 'progressive' ? '🔵' : '⚪'} Viewing as a <strong>{persona}</strong> reader — articles re-ranked by political leaning
          </div>
        )}
      </div>

      <div className="split-reality-grid">
        {COLUMNS.map(col => {
          const docs = narrativeSplit[col.key] || [];
          return (
            <div
              key={col.key}
              className="split-column"
              style={{ '--col-color': col.color, '--col-bg': col.bg, '--col-border': col.border }}
            >
              <div className="split-column-header">
                <span className="split-column-icon">{col.icon}</span>
                <div>
                  <div className="split-column-label">{col.label}</div>
                  <div className="split-column-desc">{col.desc}</div>
                </div>
                <span className="split-column-count">{docs.length}</span>
              </div>

              <div className="split-column-body">
                {docs.length === 0 ? (
                  <div className="split-empty">No articles in this category</div>
                ) : (
                  sortByPersona(docs).slice(0, 10).map(node => (
                    <ArticleCard
                      key={node.id}
                      node={node}
                      relevantIds={relevantIds}
                      irrelevantIds={irrelevantIds}
                      onMarkRelevant={onMarkRelevant}
                      onMarkIrrelevant={onMarkIrrelevant}
                      activeModel={activeModel}
                    />
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
