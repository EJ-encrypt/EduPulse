/**
 * MVP deterministic thresholds for Projected Aggregate / Performance
 * Intelligence. Centralized here so the projection model can be tuned
 * without hunting through the calculation logic in projected-aggregate.util.ts.
 *
 * This is a transparent, rule-based model by design — no ML, no opaque
 * statistics. Every number here has a single, named purpose.
 */
export const PROJECTED_AGGREGATE_CONFIG = {

  // A subject's ongoing quiz/topic evidence only becomes usable once BOTH
  // floors are met. This mirrors the evidence-floor concept in
  // topic-performance.constants.ts, but pooled across the WHOLE subject
  // (every topic, every submitted attempt) rather than per-topic — so the
  // floor is deliberately higher than MIN_TOPIC_QUESTIONS/MIN_TOPIC_MARKS.
  MIN_SUBJECT_QUESTIONS: 8,
  MIN_SUBJECT_MARKS: 16,

  // "HIGH" subject evidence strength requires evidence at this multiple of
  // the minimum floor, on both axes — same shape as the topic-performance
  // HIGH_CONFIDENCE_*_MULTIPLIER idea.
  HIGH_EVIDENCE_QUESTIONS_MULTIPLIER: 2,
  HIGH_EVIDENCE_MARKS_MULTIPLIER: 2,

  // The projection looks at this many of the most recent Mocks. The range
  // runs from the best to the worst of them, and the most likely value is
  // their recency-weighted average (weights 1, 2, 3).
  RECENT_MOCKS_WINDOW: 3,

  // With RECENT_MOCKS_WINDOW Mocks whose aggregates differ by at most this
  // much, confidence is HIGH. One Mock is always LOW, two MODERATE.
  HIGH_CONFIDENCE_MAX_SPREAD: 6,

} as const;

export const MOCK_GRADE_MIN = 1;
export const MOCK_GRADE_MAX = 9;

export const REQUIRED_CORE_COUNT = 4;
export const MIN_ELIGIBLE_COUNT = 2;
export const SELECTED_ELIGIBLE_COUNT = 2;

// 6 selected subjects * grade bounds [1, 9].
export const AGGREGATE_MIN = 6;
export const AGGREGATE_MAX = 54;
