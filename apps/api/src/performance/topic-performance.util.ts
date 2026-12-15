import { TOPIC_PERFORMANCE_CONFIG } from './topic-performance.constants';

export type TopicClassification =
  | 'INSUFFICIENT_DATA'
  | 'WEAK'
  | 'DEVELOPING'
  | 'PROFICIENT'
  | 'STRONG';

export type TopicConfidence =
  | 'INSUFFICIENT'
  | 'MODERATE'
  | 'HIGH';

export interface TopicPerformance {
  topicId: string;
  topicName: string;
  topicIsActive: boolean;
  percentage: number | null;
  marksEarned: number;
  marksAvailable: number;
  questionsAnswered: number;
  quizzesIncluded: number;
  classification: TopicClassification;
  confidence: TopicConfidence;
}

export interface SubjectTopicPerformance {
  subjectId: string;
  subjectName: string;
  topics: TopicPerformance[];
}

/**
 * Shape of the Prisma query result this aggregation is built from:
 * one row per submitted QuizAttempt, each carrying only the StudentAnswer
 * rows that actually exist (see buildTopicEvidenceRows for why a missing
 * row is not the same as an incorrect answer).
 */
export interface RawAttemptForTopicPerformance {
  quizId: string;
  answers: {
    selectedAnswer: number;
    question: {
      marks: number;
      correctAnswer: number;
      topicId: string | null;
      topic: {
        id: string;
        name: string;
        isActive: boolean;
      } | null;
    };
  }[];
}

export interface TopicEvidenceRow {
  topicId: string;
  topicName: string;
  topicIsActive: boolean;
  quizId: string;
  marks: number;
  isCorrect: boolean;
}

/**
 * Flattens submitted attempts into one evidence row per classified,
 * answered question.
 *
 * - A question with `topicId = null` (unclassified) is skipped entirely —
 *   it already counted toward the quiz's whole-quiz score and must not
 *   also be folded into an implicit/"Miscellaneous" topic here.
 * - A question the student never answered has no StudentAnswer row at all
 *   (submitQuiz only creates rows for answers actually submitted), so it
 *   simply never appears in `attempt.answers` — it is not treated as
 *   correct or incorrect, and does not contribute to marksAvailable or
 *   questionsAnswered.
 */
export function buildTopicEvidenceRows(
  attempts: RawAttemptForTopicPerformance[],
): TopicEvidenceRow[] {

  const rows: TopicEvidenceRow[] = [];

  for (const attempt of attempts) {

    for (const answer of attempt.answers) {

      const { question } = answer;

      if (!question.topicId || !question.topic) {
        continue;
      }

      rows.push({
        topicId: question.topic.id,
        topicName: question.topic.name,
        topicIsActive: question.topic.isActive,
        quizId: attempt.quizId,
        marks: question.marks,
        isCorrect: answer.selectedAnswer === question.correctAnswer,
      });

    }

  }

  return rows;

}

export function meetsEvidenceFloor(
  questionsAnswered: number,
  marksAvailable: number,
): boolean {

  return (
    questionsAnswered >= TOPIC_PERFORMANCE_CONFIG.MIN_TOPIC_QUESTIONS &&
    marksAvailable >= TOPIC_PERFORMANCE_CONFIG.MIN_TOPIC_MARKS
  );

}

export function classifyPercentage(
  percentage: number,
): TopicClassification {

  if (percentage >= TOPIC_PERFORMANCE_CONFIG.STRONG_MIN_PERCENTAGE) {
    return 'STRONG';
  }

  if (percentage >= TOPIC_PERFORMANCE_CONFIG.PROFICIENT_MIN_PERCENTAGE) {
    return 'PROFICIENT';
  }

  if (percentage >= TOPIC_PERFORMANCE_CONFIG.DEVELOPING_MIN_PERCENTAGE) {
    return 'DEVELOPING';
  }

  return 'WEAK';

}

/**
 * Evidence-strength indicator — NOT a statistical confidence interval.
 * INSUFFICIENT mirrors the classification floor; HIGH requires evidence
 * at HIGH_CONFIDENCE_*_MULTIPLIER times the minimum floor on both axes.
 */
export function deriveConfidence(
  questionsAnswered: number,
  marksAvailable: number,
): TopicConfidence {

  if (!meetsEvidenceFloor(questionsAnswered, marksAvailable)) {
    return 'INSUFFICIENT';
  }

  const highQuestionEvidence =
    questionsAnswered >=
    TOPIC_PERFORMANCE_CONFIG.MIN_TOPIC_QUESTIONS *
      TOPIC_PERFORMANCE_CONFIG.HIGH_CONFIDENCE_QUESTIONS_MULTIPLIER;

  const highMarkEvidence =
    marksAvailable >=
    TOPIC_PERFORMANCE_CONFIG.MIN_TOPIC_MARKS *
      TOPIC_PERFORMANCE_CONFIG.HIGH_CONFIDENCE_MARKS_MULTIPLIER;

  return highQuestionEvidence && highMarkEvidence ? 'HIGH' : 'MODERATE';

}

export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Pools evidence rows by topic and computes mark-weighted accuracy:
 * marksEarned / marksAvailable, summed across every eligible submitted
 * attempt — never averaged per-quiz and never per-attempt.
 *
 * Topics are returned only if the student has at least one evidence row
 * for them (no fabricated "0%" entries for unencountered topics — see
 * buildTopicEvidenceRows and the caller for how absence of data is
 * represented instead).
 *
 * Inactive topics are NOT excluded: a topic's `isActive` flag only governs
 * whether it is currently selectable for new questions, not whether its
 * historical performance remains analyzable.
 */
export function aggregateTopicPerformance(
  rows: TopicEvidenceRow[],
): TopicPerformance[] {

  interface TopicAccumulator {
    topicId: string;
    topicName: string;
    topicIsActive: boolean;
    marksEarned: number;
    marksAvailable: number;
    questionsAnswered: number;
    quizIds: Set<string>;
  }

  const accumulators = new Map<string, TopicAccumulator>();

  for (const row of rows) {

    let acc = accumulators.get(row.topicId);

    if (!acc) {
      acc = {
        topicId: row.topicId,
        topicName: row.topicName,
        topicIsActive: row.topicIsActive,
        marksEarned: 0,
        marksAvailable: 0,
        questionsAnswered: 0,
        quizIds: new Set<string>(),
      };
      accumulators.set(row.topicId, acc);
    }

    acc.marksAvailable += row.marks;
    acc.questionsAnswered += 1;
    acc.quizIds.add(row.quizId);

    if (row.isCorrect) {
      acc.marksEarned += row.marks;
    }

  }

  const topics: TopicPerformance[] = Array.from(accumulators.values()).map(
    (acc) => {

      const rawPercentage =
        (acc.marksEarned / acc.marksAvailable) * 100;

      const floorMet = meetsEvidenceFloor(
        acc.questionsAnswered,
        acc.marksAvailable,
      );

      return {
        topicId: acc.topicId,
        topicName: acc.topicName,
        topicIsActive: acc.topicIsActive,
        percentage: floorMet ? round2(rawPercentage) : null,
        marksEarned: acc.marksEarned,
        marksAvailable: acc.marksAvailable,
        questionsAnswered: acc.questionsAnswered,
        quizzesIncluded: acc.quizIds.size,
        classification: floorMet
          ? classifyPercentage(rawPercentage)
          : 'INSUFFICIENT_DATA',
        confidence: deriveConfidence(
          acc.questionsAnswered,
          acc.marksAvailable,
        ),
      };

    },
  );

  topics.sort((a, b) => {

    if (a.topicIsActive !== b.topicIsActive) {
      return a.topicIsActive ? -1 : 1;
    }

    return a.topicName.localeCompare(b.topicName);

  });

  return topics;

}
