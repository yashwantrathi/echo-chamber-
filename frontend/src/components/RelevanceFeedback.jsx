/**
 * RelevanceFeedback — thumbs up/down per article card.
 * Used inside SplitRealityView and ClusterPanel article lists.
 */
export default function RelevanceFeedback({ nodeId, relevantIds, irrelevantIds, onMarkRelevant, onMarkIrrelevant }) {
  const isRelevant   = relevantIds.has(nodeId);
  const isIrrelevant = irrelevantIds.has(nodeId);

  return (
    <div className="relevance-feedback" title="Mark relevance to improve rankings">
      <button
        id={`feedback-relevant-${nodeId}`}
        className={`feedback-btn feedback-btn-up ${isRelevant ? 'active' : ''}`}
        onClick={e => { e.preventDefault(); e.stopPropagation(); onMarkRelevant(nodeId); }}
        title="Mark as Relevant"
        aria-pressed={isRelevant}
      >
        👍
      </button>
      <button
        id={`feedback-irrelevant-${nodeId}`}
        className={`feedback-btn feedback-btn-down ${isIrrelevant ? 'active' : ''}`}
        onClick={e => { e.preventDefault(); e.stopPropagation(); onMarkIrrelevant(nodeId); }}
        title="Mark as Not Relevant"
        aria-pressed={isIrrelevant}
      >
        👎
      </button>
    </div>
  );
}
