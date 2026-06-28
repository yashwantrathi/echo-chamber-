import { useState, useCallback, useEffect, useMemo, lazy, Suspense } from 'react';
import { useSearch } from './hooks/useSearch';
import { useRelevanceFeedback } from './hooks/useRelevanceFeedback';

// Existing components (unchanged)
import SearchBar        from './components/SearchBar';
import Graph3D          from './components/Graph3D';
import ClusterPanel     from './components/ClusterPanel';
import BiasMeter        from './components/BiasMeter';
import EchoChamberScore from './components/EchoChamberScore';
import QueryExpansion   from './components/QueryExpansion';
import NodeTooltip      from './components/NodeTooltip';
import LoadingOrb       from './components/LoadingOrb';

// New components
import RetrievalSelector    from './components/RetrievalSelector';
import SplitRealityView     from './components/SplitRealityView';
import EchoHeatmap          from './components/EchoHeatmap';
import EvaluationDashboard  from './components/EvaluationDashboard';
import NarrativeTimeline    from './components/NarrativeTimeline';
import RadarChart           from './components/RadarChart';
import BiasSpectrum         from './components/BiasSpectrum';
import PersonaFilter        from './components/PersonaFilter';
import ExplainPanel         from './components/ExplainPanel';

// Lazy-loaded heavy modal
const DistributedSearchFlow = lazy(() => import('./components/DistributedSearchFlow'));


export default function App() {
  const {
    status, query, nodes, links, clusters, step, error,
    echoScore, duplicateLinks, expandedTerms,
    queryExpansion, biasData, retrievalComparison, narrativeSplit,
    search, reset,
  } = useSearch();

  const {
    relevantIds, irrelevantIds, metrics, isSubmitting,
    markRelevant, markIrrelevant, clearFeedback,
    submitFeedback, feedbackCount,
  } = useRelevanceFeedback();

  const [tooltip, setTooltip]             = useState({ node: null, position: null });
  const [activeCluster, setActiveCluster] = useState(null);
  const [globalError, setGlobalError]     = useState(null);
  const [mainTab, setMainTab]             = useState('graph');
  const [panelTab, setPanelTab]           = useState('analysis');
  const [activeModel, setActiveModel]     = useState('bm25');
  const [showDistFlow, setShowDistFlow]   = useState(false);
  const [expandQueries, setExpandQueries] = useState(true);
  const [persona, setPersona]             = useState(null);       // NEW
  const [explainDocId, setExplainDocId]   = useState(null);       // NEW
  const [autoMetrics, setAutoMetrics]     = useState(null);       // NEW

  // Reset tabs on new search
  useEffect(() => {
    if (status === 'done') {
      setMainTab('graph');
      setPanelTab('analysis');
      setActiveCluster(null);
      setPersona(null);
      setExplainDocId(null);
      setAutoMetrics(null);
      clearFeedback();
    }
  }, [query, status]);

  const handleError     = (e) => setGlobalError(e.message || String(e));
  const handleRejection = (e) => setGlobalError(e.reason?.message || String(e.reason));
  useEffect(() => {
    window.addEventListener('error', handleError);
    window.addEventListener('unhandledrejection', handleRejection);
    return () => {
      window.removeEventListener('error', handleError);
      window.removeEventListener('unhandledrejection', handleRejection);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-clear global errors after 4 seconds
  useEffect(() => {
    if (!globalError) return;
    const t = setTimeout(() => setGlobalError(null), 4000);
    return () => clearTimeout(t);
  }, [globalError]);

  const duplicateIds = useMemo(() => {
    const ids = new Set();
    duplicateLinks.forEach(l => {
      const src = typeof l.source === 'object' ? l.source?.id : l.source;
      const tgt = typeof l.target === 'object' ? l.target?.id : l.target;
      if (src) ids.add(src);
      if (tgt) ids.add(tgt);
    });
    return ids;
  }, [duplicateLinks]);

  // Per-doc scores for evaluation
  const perDocScores = useMemo(() =>
    retrievalComparison?.perDoc || [],
    [retrievalComparison]
  );

  // Active cluster object
  const activeClusterObj = useMemo(() =>
    clusters.find(c => c.id === activeCluster) || null,
    [clusters, activeCluster]
  );

  const handleNodeHover = useCallback((node) => {
    setTooltip(node
      ? { node, position: { x: window._mouseX || 0, y: window._mouseY || 0 } }
      : { node: null, position: null }
    );
  }, []);

  // Single click: toggle cluster highlight
  const handleNodeClick = useCallback((node) => {
    if (node) setActiveCluster(prev => prev === node.cluster ? null : node.cluster);
  }, []);

  // Double click: open explain panel
  const handleNodeDblClick = useCallback((node) => {
    if (node) setExplainDocId(node.id);
  }, []);

  const handleMouseMove = useCallback((e) => {
    window._mouseX = e.clientX;
    window._mouseY = e.clientY;
    if (tooltip.node) {
      setTooltip(t => ({ ...t, position: { x: e.clientX, y: e.clientY } }));
    }
  }, [tooltip.node]);

  const isLanding = status === 'idle' || status === 'error';
  const isLoading = status === 'loading';
  const isDone    = status === 'done';

  // Sort nodes by active retrieval model + persona bias filter
  const sortedNodes = useMemo(() => {
    if (!nodes.length) return nodes;
    const field = activeModel === 'bool' ? 'boolScore' : activeModel === 'tfidf' ? 'tfidfScore' : 'bm25Score';
    let sorted = [...nodes].sort((a, b) => (b[field] || 0) - (a[field] || 0));
    if (persona === 'progressive') {
      // Boost left-leaning docs (biasScore < 0)
      sorted = [...sorted].sort((a, b) => (a.biasScore || 0) - (b.biasScore || 0));
    } else if (persona === 'conservative') {
      // Boost right-leaning docs (biasScore > 0)
      sorted = [...sorted].sort((a, b) => (b.biasScore || 0) - (a.biasScore || 0));
    }
    return sorted;
  }, [nodes, activeModel, persona]);

  // ── Landing screen ─────────────────────────────────────────────
  if (isLanding) {
    return (
      <div className="landing" onMouseMove={handleMouseMove}>
        <div className="landing-bg" />
        {[1,2,3,4,5].map(i => <div key={i} className={`orb orb-${i}`} />)}

        <div className="landing-content animate-in">
          <div className="landing-eyebrow">
            <span />
            AI-Powered Bias-Aware Metasearch · BM25 + K-Means
          </div>

          <h1 className="landing-title">Echo Chamber</h1>

          <p className="landing-subtitle">
            Search any topic. Fetch from <strong>NewsAPI</strong> &amp; <strong>Reddit</strong>,
            rank with <strong>BM25 / TF-IDF / Boolean</strong>, cluster via <strong>K-Means</strong>,
            detect <strong>bias</strong>, score the <strong>polarization index</strong> live.
          </p>

          <div className="cluster-pills">
            {[
              { label: '🔹 Multi-Model Retrieval',      cls: 'pill-academic' },
              { label: '🔸 Echo Chamber Score',          cls: 'pill-pessimist' },
              { label: '🔷 Bias Analysis',               cls: 'pill-optimist' },
              { label: '🔶 Split-Reality View',          cls: 'pill-fringe' },
              { label: '⚡ Distributed Search',          cls: 'pill-academic' },
              { label: '📊 IR Evaluation Dashboard',     cls: 'pill-pessimist' },
            ].map(p => (
              <div key={p.label} className={`cluster-pill ${p.cls}`}>{p.label}</div>
            ))}
          </div>

          {/* Query expansion toggle */}
          <div className="landing-toggle-row">
            <label className="toggle-label" htmlFor="expand-toggle">
              Query Expansion
            </label>
            <button
              id="expand-toggle"
              className={`toggle-btn ${expandQueries ? 'on' : 'off'}`}
              onClick={() => setExpandQueries(e => !e)}
              aria-pressed={expandQueries}
            >
              <span className="toggle-knob" />
            </button>
            <span className="toggle-hint">{expandQueries ? 'Synonyms enabled' : 'Off'}</span>
          </div>

          <SearchBar onSearch={(q) => search(q, expandQueries)} disabled={isLoading} />

          {/* Arch diagram trigger */}
          <button
            className="dist-flow-trigger"
            onClick={() => setShowDistFlow(true)}
            id="show-dist-flow-btn"
          >
            ⚡ View Search Architecture
          </button>

          {error && (
            <div style={{ marginTop: 16, color: '#ef4444', fontSize: 13 }}>
              ⚠️ {error} — Is the backend running on port 3001?
            </div>
          )}
        </div>

        {showDistFlow && (
          <Suspense fallback={null}>
            <DistributedSearchFlow onClose={() => setShowDistFlow(false)} />
          </Suspense>
        )}
      </div>
    );
  }

  // ── Results screen ─────────────────────────────────────────────
  return (
    <div className="app-layout" onMouseMove={handleMouseMove}>
      {/* Header */}
      <header className="app-header">
        <div className="header-logo" onClick={reset} role="button" tabIndex={0}
          onKeyDown={e => e.key === 'Enter' && reset()}>
          Echo Chamber
        </div>

        {query && (
          <div className="header-query-pill" id="current-query-display">
            <span className="dot" />
            {query}
            {queryExpansion?.expansionTerms?.length > 0 && (
              <span className="header-expansion-badge" title={`Expanded with: ${queryExpansion.expansionTerms.join(', ')}`}>
                +{queryExpansion.expansionTerms.length} terms
              </span>
            )}
          </div>
        )}

        <div className="header-actions">
          <PersonaFilter persona={persona} onPersonaChange={setPersona} />
          <button
            className="header-icon-btn"
            onClick={() => setShowDistFlow(true)}
            title="Search Architecture"
            id="header-dist-btn"
          >
            ⚡
          </button>
          <button className="header-new-search" onClick={reset} id="new-search-btn">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor"
              strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
            </svg>
            New Search
          </button>
        </div>
      </header>

      {globalError && (
        <div style={{
          position: 'absolute', top: 60, left: '50%', transform: 'translateX(-50%)',
          background: '#ef4444', color: 'white', padding: '12px 24px',
          borderRadius: 8, zIndex: 9999, whiteSpace: 'pre-wrap', maxWidth: '80%',
        }}>
          <strong>Error:</strong><br />{globalError}
        </div>
      )}

      {/* Main Tab Bar */}
      {isDone && (
        <div className="main-tab-bar">
          {[
            { id: 'graph',    label: '🌐 Graph',         },
            { id: 'split',    label: '⚖️ Split Reality',  },
            { id: 'timeline', label: '📅 Timeline',       },
          ].map(tab => (
            <button
              key={tab.id}
              id={`main-tab-${tab.id}`}
              className={`main-tab-btn ${mainTab === tab.id ? 'active' : ''}`}
              onClick={() => setMainTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      )}

      {/* Main */}
      <main className="app-main">
        {/* ── Graph Tab ─────────────────────────────────────────── */}
        {(isLoading || mainTab === 'graph') && (
          <div className="graph-area" style={{ display: mainTab === 'graph' || isLoading ? 'block' : 'none' }}>
            {isLoading && <LoadingOrb step={step} />}

            {isDone && (
              <>
                {/* Stats overlay */}
                <div className="graph-overlay-top">
                  <div className="graph-stat">
                    <span>📄</span>
                    <strong>{nodes.length}</strong> documents analyzed
                  </div>
                  <div className="graph-stat">
                    <span>🎯</span>
                    <strong>{clusters.filter(c => c.count > 0).length}</strong> echo chambers
                  </div>
                  {duplicateLinks.length > 0 && (
                    <div className="graph-stat graph-stat-dup">
                      <span>📡</span>
                      <strong>{duplicateLinks.length}</strong> syndicated {duplicateLinks.length === 1 ? 'story' : 'stories'}
                    </div>
                  )}
                  {feedbackCount > 0 && (
                    <div className="graph-stat" style={{ borderColor: 'rgba(99,102,241,0.4)', background: 'rgba(99,102,241,0.08)' }}>
                      <span>💬</span>
                      <strong>{feedbackCount}</strong> feedback marks
                    </div>
                  )}
                </div>

                {expandedTerms.length > 0 && (
                  <div className="graph-expansion-wrap">
                    <QueryExpansion query={query} terms={expandedTerms} />
                  </div>
                )}

                <Graph3D
                  nodes={sortedNodes}
                  links={links}
                  duplicateLinks={duplicateLinks}
                  activeCluster={activeCluster}
                  onNodeHover={handleNodeHover}
                  onNodeClick={handleNodeClick}
                  onNodeDblClick={handleNodeDblClick}
                />

                <div className="graph-hint">
                  🖱️ Drag to rotate &nbsp;·&nbsp; Scroll to zoom &nbsp;·&nbsp; Click = highlight cluster &nbsp;·&nbsp; <strong>Right-click = explain article</strong>
                  {duplicateLinks.length > 0 && (
                    <span style={{ color: '#fbbf24', marginLeft: 12 }}>
                      · 🟡 Amber links = syndicated stories
                    </span>
                  )}
                </div>
              </>
            )}
          </div>
        )}

        {/* ── Split Reality Tab ──────────────────────────────────── */}
        {isDone && mainTab === 'split' && (
          <div className="tab-content-area">
            <SplitRealityView
              narrativeSplit={narrativeSplit}
              relevantIds={relevantIds}
              irrelevantIds={irrelevantIds}
              onMarkRelevant={markRelevant}
              onMarkIrrelevant={markIrrelevant}
              activeModel={activeModel}
              persona={persona}
            />
          </div>
        )}

        {/* ── Timeline Tab ──────────────────────────────────────── */}
        {isDone && mainTab === 'timeline' && (
          <div className="tab-content-area">
            <div className="timeline-page">
              <NarrativeTimeline clusters={clusters} />
              <EchoHeatmap nodes={nodes} clusters={clusters} echoScore={echoScore} />
            </div>
          </div>
        )}

        {/* Side Panel */}
        <aside className={`side-panel ${isDone ? 'visible' : ''}`} id="side-panel">
          {/* Panel Tab Bar */}
          {isDone && (
            <div className="panel-tab-bar">
              {[
                { id: 'analysis', label: '📊 Analysis' },
                { id: 'bias',     label: '⚖️ Bias'     },
                { id: 'metrics',  label: '📈 Metrics'  },
              ].map(tab => (
                <button
                  key={tab.id}
                  id={`panel-tab-${tab.id}`}
                  className={`panel-tab-btn ${panelTab === tab.id ? 'active' : ''}`}
                  onClick={() => setPanelTab(tab.id)}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}

          <div className="panel-scroll">
            {isDone && clusters.length > 0 && (
              <>
                {/* ── Analysis Panel ── */}
                {panelTab === 'analysis' && (
                  <>
                    <EchoChamberScore score={echoScore} dupCount={duplicateLinks.length} />
                    <BiasMeter clusters={clusters} />
                    <RetrievalSelector
                      activeModel={activeModel}
                      onModelChange={setActiveModel}
                      retrievalComparison={retrievalComparison}
                    />
                    <ClusterPanel
                      clusters={clusters}
                      nodes={sortedNodes}
                      activeCluster={activeCluster}
                      onClusterClick={setActiveCluster}
                      duplicateIds={duplicateIds}
                    />
                    {activeClusterObj && (
                      <RadarChart
                        cluster={activeClusterObj}
                        nodes={nodes}
                        echoScore={echoScore}
                      />
                    )}
                    {/* AI Cluster Summary */}
                    {activeClusterObj?.aiSummary && (
                      <div className="ai-summary-card">
                        <div className="panel-section-title">🤖 AI Cluster Summary</div>
                        <p className="ai-summary-text">{activeClusterObj.aiSummary}</p>
                      </div>
                    )}
                  </>
                )}

                {/* ── Bias Panel ── */}
                {panelTab === 'bias' && (
                  <>
                    <BiasSpectrum biasData={biasData} />
                    <BiasMeter clusters={clusters} />
                  </>
                )}

                {/* ── Metrics Panel ── */}
                {panelTab === 'metrics' && (
                  <EvaluationDashboard
                    metrics={autoMetrics || metrics}
                    feedbackCount={feedbackCount}
                    isSubmitting={isSubmitting}
                    onSubmit={submitFeedback}
                    perDocScores={perDocScores}
                    query={query}
                    onAutoEvaluateComplete={(data) => {
                      setAutoMetrics({
                        overallMetrics:  data.overallMetrics,
                        modelComparison: data.modelComparison,
                      });
                    }}
                  />
                )}
              </>
            )}
          </div>
        </aside>
      </main>

      {/* Tooltip */}
      <NodeTooltip node={tooltip.node} position={tooltip.position} duplicateIds={duplicateIds} />

      {/* Explain Panel */}
      {explainDocId && (
        <ExplainPanel docId={explainDocId} onClose={() => setExplainDocId(null)} />
      )}

      {/* Distributed Search Flow Modal */}
      {showDistFlow && (
        <Suspense fallback={null}>
          <DistributedSearchFlow onClose={() => setShowDistFlow(false)} />
        </Suspense>
      )}
    </div>
  );
}
