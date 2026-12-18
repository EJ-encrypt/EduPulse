/**
 * The single rule for judging how well a student knows a topic.
 *
 * Every page that labels a topic (student My progress, teacher and admin
 * Performance, the teacher's class view, Practice activity) uses this, so a
 * topic gets the same label everywhere.
 */
export const TOPIC_MASTERY = {
  /** Fewer answered questions than this and the topic is not labelled yet. */
  MIN_QUESTIONS: 5,
  /** Percentage breakpoints (inclusive lower bounds). */
  DEVELOPING_MIN: 50,
  PROFICIENT_MIN: 70,
  STRONG_MIN: 85,
} as const;

export type TopicBand = 'WEAK' | 'DEVELOPING' | 'PROFICIENT' | 'STRONG';

export function bandForPercentage(percentage: number): TopicBand {
  if (percentage >= TOPIC_MASTERY.STRONG_MIN) return 'STRONG';
  if (percentage >= TOPIC_MASTERY.PROFICIENT_MIN) return 'PROFICIENT';
  if (percentage >= TOPIC_MASTERY.DEVELOPING_MIN) return 'DEVELOPING';
  return 'WEAK';
}
