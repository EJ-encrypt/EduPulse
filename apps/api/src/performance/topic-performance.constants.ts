/**
 * MVP evidence/classification thresholds for Student Topic Performance.
 * Deliberately centralized here so they can be tuned later without
 * hunting through the aggregation logic.
 */
export const TOPIC_PERFORMANCE_CONFIG = {

  // A topic only receives a definitive classification once BOTH floors are met.
  MIN_TOPIC_QUESTIONS: 5,
  MIN_TOPIC_MARKS: 10,

  // "HIGH" confidence requires evidence at this multiple of the minimum floor,
  // on both axes (questions and marks).
  HIGH_CONFIDENCE_QUESTIONS_MULTIPLIER: 2,
  HIGH_CONFIDENCE_MARKS_MULTIPLIER: 2,

  // Percentage breakpoints (inclusive lower bound), only applied once the
  // evidence floor above is satisfied.
  DEVELOPING_MIN_PERCENTAGE: 50,
  PROFICIENT_MIN_PERCENTAGE: 70,
  STRONG_MIN_PERCENTAGE: 85,

} as const;
