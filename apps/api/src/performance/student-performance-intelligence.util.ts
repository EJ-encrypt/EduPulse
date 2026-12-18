/**
 * Pure Student Performance Intelligence rollup: subject grouping, topic
 * classification, Strong Areas, and Focus Areas, built on top of the
 * existing (unmodified) topic-performance evidence-floor, classification,
 * and evidence-strength rules — see classifyPercentage/deriveConfidence/
 * meetsEvidenceFloor in topic-performance.util.ts, reused here directly so
 * a topic and the subject it belongs to can never drift out of sync.
 *
 * Framework-free: no Prisma, no NestJS. The caller resolves raw submitted
 * QuizAttempt/StudentAnswer/Question/Topic data (via
 * buildTimestampedTopicEvidenceRows) and this module does the rest.
 */

import {
  classifyPercentage,
  deriveConfidence,
  meetsEvidenceFloor,
  round2,
  type TopicClassification,
  type TopicConfidence,
} from './topic-performance.util';

import {
  FOCUS_PRIORITY_TIER,
  STRONG_AREA_TIER,
  MIN_ATTEMPTS_FOR_TREND,
} from './student-performance-intelligence.constants';

export type EvidenceStrength = 'INSUFFICIENT_DATA' | 'MODERATE' | 'HIGH';
export type TrendDirection =
  'IMPROVING' | 'STABLE' | 'DECLINING' | 'INSUFFICIENT_DATA';
export type FocusPriority = 'HIGH' | 'MEDIUM';
export type TopicPriority = 'HIGH' | 'MEDIUM' | 'LOW' | null;

export interface RawAttemptForPerformanceIntelligence {
  readonly id: string;
  readonly submittedAt: Date;
  readonly quiz: {
    readonly subjectId: string;
    readonly subject: { readonly name: string };
  };
  readonly answers: ReadonlyArray<{
    readonly selectedAnswer: number;
    readonly question: {
      readonly marks: number;
      readonly correctAnswer: number;
      readonly topicId: string | null;
      readonly topic: { readonly id: string; readonly name: string } | null;
    };
  }>;
}

export interface TimestampedTopicEvidenceRow {
  readonly attemptId: string;
  readonly submittedAt: Date;
  readonly subjectId: string;
  readonly subjectName: string;
  readonly topicId: string;
  readonly topicName: string;
  readonly marks: number;
  readonly isCorrect: boolean;
}

/**
 * Flattens submitted attempts into one evidence row per classified,
 * answered question — same "skip unclassified/unanswered questions" rule
 * as buildTopicEvidenceRows, but additionally carries attemptId/submittedAt
 * (for trend) and subjectId/subjectName (for subject grouping), which the
 * existing topic-only pipeline doesn't need.
 */
export function buildTimestampedTopicEvidenceRows(
  attempts: readonly RawAttemptForPerformanceIntelligence[],
): TimestampedTopicEvidenceRow[] {
  const rows: TimestampedTopicEvidenceRow[] = [];

  for (const attempt of attempts) {
    for (const answer of attempt.answers) {
      const { question } = answer;

      if (!question.topicId || !question.topic) {
        continue;
      }

      rows.push({
        attemptId: attempt.id,
        submittedAt: attempt.submittedAt,
        subjectId: attempt.quiz.subjectId,
        subjectName: attempt.quiz.subject.name,
        topicId: question.topic.id,
        topicName: question.topic.name,
        marks: question.marks,
        isCorrect: answer.selectedAnswer === question.correctAnswer,
      });
    }
  }

  return rows;
}

export interface TopicIntelligenceEntry {
  readonly subjectId: string;
  readonly subjectName: string;
  readonly topicId: string;
  readonly topicName: string;
  readonly performance: number | null;
  readonly classification: TopicClassification;
  readonly evidenceStrength: EvidenceStrength;
  readonly trend: TrendDirection;
  readonly priority: TopicPriority;
}

export interface SubjectIntelligenceEntry {
  readonly subjectId: string;
  readonly subjectName: string;
  readonly performance: number | null;
  readonly classification: TopicClassification;
  readonly evidenceStrength: EvidenceStrength;
  readonly trend: TrendDirection;
  readonly topics: readonly TopicIntelligenceEntry[];
}

export interface StrongAreaEntry {
  readonly subjectId: string;
  readonly subjectName: string;
  readonly topicId: string;
  readonly topicName: string;
  readonly performance: number;
  readonly evidenceStrength: 'MODERATE' | 'HIGH';
  readonly trend: TrendDirection;
}

export interface FocusAreaEntry {
  readonly subjectId: string;
  readonly subjectName: string;
  readonly topicId: string;
  readonly topicName: string;
  readonly performance: number;
  readonly classification: 'WEAK' | 'DEVELOPING';
  readonly evidenceStrength: 'MODERATE' | 'HIGH';
  readonly priority: FocusPriority;
  readonly trend: TrendDirection;
}

export interface StudentPerformanceIntelligenceOverview {
  readonly assessedTopicCount: number;
  readonly strongCount: number;
  readonly proficientCount: number;
  readonly developingCount: number;
  readonly weakCount: number;
  readonly insufficientDataCount: number;
}

export interface StudentPerformanceIntelligenceResult {
  readonly overview: StudentPerformanceIntelligenceOverview;
  readonly subjects: readonly SubjectIntelligenceEntry[];
  readonly strongAreas: readonly StrongAreaEntry[];
  readonly focusAreas: readonly FocusAreaEntry[];
}

export function mapEvidenceStrength(
  confidence: TopicConfidence,
): EvidenceStrength {
  return confidence === 'INSUFFICIENT' ? 'INSUFFICIENT_DATA' : confidence;
}

export function poolRows(
  rows: readonly { marks: number; isCorrect: boolean }[],
): { marksEarned: number; marksAvailable: number; questionsAnswered: number } {
  let marksEarned = 0;
  let marksAvailable = 0;
  let questionsAnswered = 0;

  for (const row of rows) {
    marksAvailable += row.marks;
    questionsAnswered += 1;
    if (row.isCorrect) {
      marksEarned += row.marks;
    }
  }

  return { marksEarned, marksAvailable, questionsAnswered };
}

/**
 * Pools a set of evidence rows (a topic's rows, or a whole subject's rows
 * across every one of its topics) into a classification — mark-weighted,
 * never averaged, and gated by the exact same evidence floor as the
 * existing topic-performance pipeline.
 */
export function classifyPooledRows(
  rows: readonly { marks: number; isCorrect: boolean }[],
): {
  performance: number | null;
  classification: TopicClassification;
  evidenceStrength: EvidenceStrength;
} {
  const { marksEarned, marksAvailable, questionsAnswered } = poolRows(rows);

  const floorMet = meetsEvidenceFloor(questionsAnswered, marksAvailable);
  const rawPercentage =
    marksAvailable > 0 ? (marksEarned / marksAvailable) * 100 : 0;

  return {
    performance: floorMet ? round2(rawPercentage) : null,
    classification: floorMet
      ? classifyPercentage(rawPercentage)
      : 'INSUFFICIENT_DATA',
    evidenceStrength: mapEvidenceStrength(
      deriveConfidence(questionsAnswered, marksAvailable),
    ),
  };
}

/**
 * Trend is a SEPARATE, harder-to-earn signal from classification: the
 * student's chronological attempts (by distinct attemptId, ordered by
 * submittedAt) touching this topic/subject are split into an earlier half
 * and a later half, each independently required to clear the same
 * evidence floor as classification. Only then are the two halves' pooled
 * percentages compared — higher percentage is better (the OPPOSITE
 * direction from Mock grade trend, where a lower grade number is better;
 * this function only ever looks at quiz/topic percentages, never grades).
 */
export function deriveTrend(
  rows: readonly {
    attemptId: string;
    submittedAt: Date;
    marks: number;
    isCorrect: boolean;
  }[],
): TrendDirection {
  const attemptSubmittedAt = new Map<string, number>();

  for (const row of rows) {
    if (!attemptSubmittedAt.has(row.attemptId)) {
      attemptSubmittedAt.set(row.attemptId, row.submittedAt.getTime());
    }
  }

  const orderedAttemptIds = Array.from(attemptSubmittedAt.keys()).sort(
    (a, b) => attemptSubmittedAt.get(a)! - attemptSubmittedAt.get(b)!,
  );

  if (orderedAttemptIds.length < MIN_ATTEMPTS_FOR_TREND) {
    return 'INSUFFICIENT_DATA';
  }

  const splitIndex = Math.ceil(orderedAttemptIds.length / 2);
  const earlierIds = new Set(orderedAttemptIds.slice(0, splitIndex));
  const laterIds = new Set(orderedAttemptIds.slice(splitIndex));

  const earlierRows = rows.filter((row) => earlierIds.has(row.attemptId));
  const laterRows = rows.filter((row) => laterIds.has(row.attemptId));

  const earlierPooled = poolRows(earlierRows);
  const laterPooled = poolRows(laterRows);

  if (
    !meetsEvidenceFloor(
      earlierPooled.questionsAnswered,
      earlierPooled.marksAvailable,
    ) ||
    !meetsEvidenceFloor(
      laterPooled.questionsAnswered,
      laterPooled.marksAvailable,
    )
  ) {
    return 'INSUFFICIENT_DATA';
  }

  const earlierPercentage =
    (earlierPooled.marksEarned / earlierPooled.marksAvailable) * 100;
  const laterPercentage =
    (laterPooled.marksEarned / laterPooled.marksAvailable) * 100;

  if (laterPercentage > earlierPercentage) {
    return 'IMPROVING';
  }

  if (laterPercentage < earlierPercentage) {
    return 'DECLINING';
  }

  return 'STABLE';
}

export function priorityFor(
  classification: TopicClassification,
): TopicPriority {
  if (classification === 'WEAK') {
    return 'HIGH';
  }

  if (classification === 'DEVELOPING') {
    return 'MEDIUM';
  }

  if (classification === 'PROFICIENT' || classification === 'STRONG') {
    return 'LOW';
  }

  return null; // INSUFFICIENT_DATA — never presented as a focus-worthy tier
}

export function focusTier(
  classification: 'WEAK' | 'DEVELOPING',
  evidenceStrength: 'MODERATE' | 'HIGH',
): number {
  if (classification === 'WEAK') {
    return evidenceStrength === 'HIGH'
      ? FOCUS_PRIORITY_TIER.WEAK_HIGH_EVIDENCE
      : FOCUS_PRIORITY_TIER.WEAK_MODERATE_EVIDENCE;
  }

  return evidenceStrength === 'HIGH'
    ? FOCUS_PRIORITY_TIER.DEVELOPING_HIGH_EVIDENCE
    : FOCUS_PRIORITY_TIER.DEVELOPING_MODERATE_EVIDENCE;
}

/**
 * Builds the full Student Performance Intelligence rollup from flattened
 * evidence rows. A subject/topic only ever appears here if the student has
 * at least one real evidence row for it — nothing is fabricated for
 * subjects/topics the student has never attempted.
 */
export function calculateStudentPerformanceIntelligence(
  rows: readonly TimestampedTopicEvidenceRow[],
): StudentPerformanceIntelligenceResult {
  interface TopicGroup {
    subjectId: string;
    subjectName: string;
    topicId: string;
    topicName: string;
    rows: TimestampedTopicEvidenceRow[];
  }

  const topicGroups = new Map<string, TopicGroup>();

  for (const row of rows) {
    let group = topicGroups.get(row.topicId);
    if (!group) {
      group = {
        subjectId: row.subjectId,
        subjectName: row.subjectName,
        topicId: row.topicId,
        topicName: row.topicName,
        rows: [],
      };
      topicGroups.set(row.topicId, group);
    }
    group.rows.push(row);
  }

  const topicResults: TopicIntelligenceEntry[] = Array.from(
    topicGroups.values(),
  ).map((group) => {
    const { performance, classification, evidenceStrength } =
      classifyPooledRows(group.rows);
    const trend = deriveTrend(group.rows);

    return {
      subjectId: group.subjectId,
      subjectName: group.subjectName,
      topicId: group.topicId,
      topicName: group.topicName,
      performance,
      classification,
      evidenceStrength,
      trend,
      priority: priorityFor(classification),
    };
  });

  const subjectIds = Array.from(new Set(topicResults.map((t) => t.subjectId)));

  const subjects: SubjectIntelligenceEntry[] = subjectIds.map((subjectId) => {
    const subjectTopics = topicResults
      .filter((t) => t.subjectId === subjectId)
      .slice()
      .sort((a, b) => a.topicName.localeCompare(b.topicName));

    const subjectRows = rows.filter((r) => r.subjectId === subjectId);
    const { performance, classification, evidenceStrength } =
      classifyPooledRows(subjectRows);
    const trend = deriveTrend(subjectRows);

    return {
      subjectId,
      subjectName: subjectTopics[0].subjectName,
      performance,
      classification,
      evidenceStrength,
      trend,
      topics: subjectTopics,
    };
  });

  subjects.sort((a, b) => a.subjectName.localeCompare(b.subjectName));

  const overview: StudentPerformanceIntelligenceOverview = {
    assessedTopicCount: topicResults.filter(
      (t) => t.classification !== 'INSUFFICIENT_DATA',
    ).length,
    strongCount: topicResults.filter((t) => t.classification === 'STRONG')
      .length,
    proficientCount: topicResults.filter(
      (t) => t.classification === 'PROFICIENT',
    ).length,
    developingCount: topicResults.filter(
      (t) => t.classification === 'DEVELOPING',
    ).length,
    weakCount: topicResults.filter((t) => t.classification === 'WEAK').length,
    insufficientDataCount: topicResults.filter(
      (t) => t.classification === 'INSUFFICIENT_DATA',
    ).length,
  };

  const strongAreas: StrongAreaEntry[] = topicResults
    .filter(
      (
        t,
      ): t is TopicIntelligenceEntry & {
        performance: number;
        evidenceStrength: 'MODERATE' | 'HIGH';
      } =>
        t.classification === 'STRONG' &&
        t.performance !== null &&
        t.evidenceStrength !== 'INSUFFICIENT_DATA',
    )
    .sort((a, b) => {
      const tierA =
        a.evidenceStrength === 'HIGH'
          ? STRONG_AREA_TIER.STRONG_HIGH_EVIDENCE
          : STRONG_AREA_TIER.STRONG_MODERATE_EVIDENCE;
      const tierB =
        b.evidenceStrength === 'HIGH'
          ? STRONG_AREA_TIER.STRONG_HIGH_EVIDENCE
          : STRONG_AREA_TIER.STRONG_MODERATE_EVIDENCE;
      if (tierA !== tierB) return tierA - tierB;
      if (b.performance !== a.performance) return b.performance - a.performance;
      return a.topicName.localeCompare(b.topicName);
    })
    .map((t) => ({
      subjectId: t.subjectId,
      subjectName: t.subjectName,
      topicId: t.topicId,
      topicName: t.topicName,
      performance: t.performance,
      evidenceStrength: t.evidenceStrength,
      trend: t.trend,
    }));

  const focusAreas: FocusAreaEntry[] = topicResults
    .filter(
      (
        t,
      ): t is TopicIntelligenceEntry & {
        performance: number;
        evidenceStrength: 'MODERATE' | 'HIGH';
        classification: 'WEAK' | 'DEVELOPING';
      } =>
        (t.classification === 'WEAK' || t.classification === 'DEVELOPING') &&
        t.performance !== null &&
        t.evidenceStrength !== 'INSUFFICIENT_DATA',
    )
    .sort((a, b) => {
      const tierA = focusTier(a.classification, a.evidenceStrength);
      const tierB = focusTier(b.classification, b.evidenceStrength);
      if (tierA !== tierB) return tierA - tierB;
      if (a.performance !== b.performance) return a.performance - b.performance;
      return a.topicName.localeCompare(b.topicName);
    })
    .map((t) => ({
      subjectId: t.subjectId,
      subjectName: t.subjectName,
      topicId: t.topicId,
      topicName: t.topicName,
      performance: t.performance,
      classification: t.classification,
      evidenceStrength: t.evidenceStrength,
      priority: t.classification === 'WEAK' ? 'HIGH' : 'MEDIUM',
      trend: t.trend,
    }));

  return { overview, subjects, strongAreas, focusAreas };
}
