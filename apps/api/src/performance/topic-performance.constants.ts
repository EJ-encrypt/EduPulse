/**
 * MVP evidence/classification thresholds for Student Topic Performance.
 * The question floor and bands come from topic-mastery.ts (shared by every
 * engine); deliberately centralized here so they can be tuned later without
 * hunting through the aggregation logic.
 */
import { TOPIC_MASTERY } from './topic-mastery';

export const TOPIC_PERFORMANCE_CONFIG = {
  // A topic only receives a definitive classification once BOTH floors are met.
  MIN_TOPIC_QUESTIONS: TOPIC_MASTERY.MIN_QUESTIONS,
  MIN_TOPIC_MARKS: 10,

  // "HIGH" confidence requires evidence at this multiple of the minimum floor,
  // on both axes (questions and marks).
  HIGH_CONFIDENCE_QUESTIONS_MULTIPLIER: 2,
  HIGH_CONFIDENCE_MARKS_MULTIPLIER: 2,

  // Percentage breakpoints (inclusive lower bound), only applied once the
  // evidence floor above is satisfied.
  DEVELOPING_MIN_PERCENTAGE: TOPIC_MASTERY.DEVELOPING_MIN,
  PROFICIENT_MIN_PERCENTAGE: TOPIC_MASTERY.PROFICIENT_MIN,
  STRONG_MIN_PERCENTAGE: TOPIC_MASTERY.STRONG_MIN,
} as const;
