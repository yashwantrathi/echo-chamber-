import { useState, useCallback } from 'react';

const FEEDBACK_URL = 'http://localhost:3001/api/feedback';

/**
 * Session-scoped relevance feedback hook.
 * Tracks relevant/irrelevant document IDs per search session.
 */
export function useRelevanceFeedback() {
  const [relevantIds, setRelevantIds]     = useState(new Set());
  const [irrelevantIds, setIrrelevantIds] = useState(new Set());
  const [metrics, setMetrics]             = useState(null);
  const [isSubmitting, setIsSubmitting]   = useState(false);

  const markRelevant = useCallback((id) => {
    setRelevantIds(prev => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
    setIrrelevantIds(prev => {
      const next = new Set(prev);
      next.delete(id); // can't be both
      return next;
    });
  }, []);

  const markIrrelevant = useCallback((id) => {
    setIrrelevantIds(prev => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
    setRelevantIds(prev => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  }, []);

  const clearFeedback = useCallback(() => {
    setRelevantIds(new Set());
    setIrrelevantIds(new Set());
    setMetrics(null);
  }, []);

  const submitFeedback = useCallback(async (perDocScores) => {
    if (relevantIds.size === 0) return;
    setIsSubmitting(true);
    try {
      const res = await fetch(FEEDBACK_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          relevantIds:   [...relevantIds],
          irrelevantIds: [...irrelevantIds],
          perDocScores,
        }),
      });
      if (!res.ok) throw new Error(`Feedback API ${res.status}`);
      const data = await res.json();
      setMetrics(data);
    } catch (err) {
      console.warn('Feedback submission failed:', err.message);
    } finally {
      setIsSubmitting(false);
    }
  }, [relevantIds, irrelevantIds]);

  return {
    relevantIds,
    irrelevantIds,
    metrics,
    isSubmitting,
    markRelevant,
    markIrrelevant,
    clearFeedback,
    submitFeedback,
    feedbackCount: relevantIds.size + irrelevantIds.size,
  };
}
