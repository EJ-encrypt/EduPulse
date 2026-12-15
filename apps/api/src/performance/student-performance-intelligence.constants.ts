/**
 * Deterministic ordering/priority rules for the Student Performance
 * Intelligence dashboard (subject/topic rollup, Strong Areas, Focus Areas).
 *
 * Evidence-floor, classification breakpoint, and evidence-strength
 * thresholds are intentionally NOT redefined here — they are reused
 * directly from TOPIC_PERFORMANCE_CONFIG (topic-performance.constants.ts)
 * so a topic and the subject it belongs to are always classified against
 * the exact same rules, whether pooled at topic grain or subject grain.
 */

// Focus Area priority tiers, most urgent first. A topic must be
// classified WEAK or DEVELOPING (i.e. already clear the evidence floor —
// INSUFFICIENT_DATA topics are never "focus areas", see FOCUS_PRIORITY_TIER)
// to appear here at all.
export const FOCUS_PRIORITY_TIER = {
  WEAK_HIGH_EVIDENCE: 1,
  WEAK_MODERATE_EVIDENCE: 2,
  DEVELOPING_HIGH_EVIDENCE: 3,
  DEVELOPING_MODERATE_EVIDENCE: 4,
} as const;

// Strong Area ordering: HIGH evidence before MODERATE, then by percentage
// descending, then topic name ascending as a final deterministic tie-break.
export const STRONG_AREA_TIER = {
  STRONG_HIGH_EVIDENCE: 1,
  STRONG_MODERATE_EVIDENCE: 2,
} as const;

// A topic-level trend comparison (or subject-level, pooled the same way)
// requires enough evidence on BOTH the earlier and later half of the
// student's chronological attempt history for that topic/subject — reusing
// the exact same evidence floor as classification, applied independently
// to each half. This deliberately makes a trend verdict harder to earn
// than a bare classification.
export const MIN_ATTEMPTS_FOR_TREND = 2;
