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

  // A trend nudge is always exactly one grade, in the direction of the
  // Mock-to-Mock movement — never more, regardless of how large the actual
  // grade jump was. This is the conservatism guard: quiz/topic evidence can
  // never move the point estimate at all, only the confidence and range
  // width around it.
  TREND_GRADE_NUDGE: 1,

  // Per-subject grade-range half-width (in grades), applied around the
  // trend-nudged projected grade. Wider when the subject's ongoing quiz
  // evidence is insufficient, narrower once real evidence exists — this is
  // what keeps the range honest instead of false precision.
  RANGE_HALF_WIDTH_INSUFFICIENT_EVIDENCE: 2,
  RANGE_HALF_WIDTH_WITH_EVIDENCE: 1,

  // Overall projection confidence is evaluated across the 6 subjects
  // actually selected into the aggregate (4 CORE + best 2 ELIGIBLE).
  // HIGH requires every selected subject to carry at least MODERATE quiz
  // evidence, at least half of them at HIGH, AND genuine multi-Mock trend
  // data (i.e. more than just Mock 1 alone).
  HIGH_CONFIDENCE_MIN_EVIDENCED_SUBJECTS: 6,
  HIGH_CONFIDENCE_MIN_STRONG_SUBJECTS: 3,
  // LOW applies when quiz/topic evidence covers this many or fewer of the
  // 6 selected subjects, regardless of Mock trend.
  LOW_CONFIDENCE_MAX_EVIDENCED_SUBJECTS: 2,

} as const;

export const MOCK_GRADE_MIN = 1;
export const MOCK_GRADE_MAX = 9;

export const REQUIRED_CORE_COUNT = 4;
export const MIN_ELIGIBLE_COUNT = 2;
export const SELECTED_ELIGIBLE_COUNT = 2;

// 6 selected subjects * grade bounds [1, 9].
export const AGGREGATE_MIN = 6;
export const AGGREGATE_MAX = 54;
