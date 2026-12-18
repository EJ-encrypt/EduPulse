/**
 * Pure Teacher Class Performance Intelligence rollup: class/subject/topic
 * aggregation, Class Strong Areas, Class Focus Areas, and a deterministic
 * Students Needing Attention list.
 *
 * Reuses the exact same evidence-floor, classification, evidence-strength,
 * trend, and priority rules as Student Performance Intelligence (imported
 * directly from student-performance-intelligence.util.ts) — a topic is
 * never classified differently here than it would be on the student's own
 * page. Only the grouping/aggregation orchestration is new: pooling across
 * an entire class instead of one student, and per-student classification
 * within the class for the attention list.
 *
 * Framework-free: no Prisma, no NestJS.
 */

import type { TopicClassification } from './topic-performance.util';

import {
  classifyPooledRows,
  deriveTrend,
  focusTier,
  type EvidenceStrength,
  type TrendDirection,
} from './student-performance-intelligence.util';

import { STRONG_AREA_TIER } from './student-performance-intelligence.constants';

import { STUDENT_ATTENTION_TIER } from './class-performance-intelligence.constants';

export interface RawAttemptForClassPerformanceIntelligence {
  readonly id: string;
  readonly studentId: string;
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

export interface ClassTimestampedTopicEvidenceRow {
  readonly attemptId: string;
  readonly studentId: string;
  readonly submittedAt: Date;
  readonly subjectId: string;
  readonly subjectName: string;
  readonly topicId: string;
  readonly topicName: string;
  readonly marks: number;
  readonly isCorrect: boolean;
}

/**
 * Flattens a class's submitted attempts into one evidence row per
 * classified, answered question — same "skip unclassified/unanswered
 * questions" rule as the student pipeline, with studentId additionally
 * carried through for per-student attention analysis and
 * studentsWithEvidence counts.
 */
export function buildClassTimestampedTopicEvidenceRows(
  attempts: readonly RawAttemptForClassPerformanceIntelligence[],
): ClassTimestampedTopicEvidenceRow[] {
  const rows: ClassTimestampedTopicEvidenceRow[] = [];

  for (const attempt of attempts) {
    for (const answer of attempt.answers) {
      const { question } = answer;

      if (!question.topicId || !question.topic) {
        continue;
      }

      rows.push({
        attemptId: attempt.id,
        studentId: attempt.studentId,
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

export interface ClassTopicIntelligenceEntry {
  readonly subjectId: string;
  readonly subjectName: string;
  readonly topicId: string;
  readonly topicName: string;
  readonly performance: number | null;
  readonly classification: TopicClassification;
  readonly evidenceStrength: EvidenceStrength;
  readonly trend: TrendDirection;
  readonly studentsWithEvidence: number;
}

export interface ClassSubjectIntelligenceEntry {
  readonly subjectId: string;
  readonly subjectName: string;
  readonly performance: number | null;
  readonly classification: TopicClassification;
  readonly evidenceStrength: EvidenceStrength;
  readonly trend: TrendDirection;
  readonly studentsWithEvidence: number;
  readonly topics: readonly ClassTopicIntelligenceEntry[];
}

export interface ClassStrongAreaEntry {
  readonly subjectId: string;
  readonly subjectName: string;
  readonly topicId: string;
  readonly topicName: string;
  readonly performance: number;
  readonly evidenceStrength: 'MODERATE' | 'HIGH';
  readonly studentsWithEvidence: number;
}

export interface ClassFocusAreaEntry {
  readonly subjectId: string;
  readonly subjectName: string;
  readonly topicId: string;
  readonly topicName: string;
  readonly performance: number;
  readonly classification: 'WEAK' | 'DEVELOPING';
  readonly evidenceStrength: 'MODERATE' | 'HIGH';
  readonly priority: 'HIGH' | 'MEDIUM';
  readonly studentsWithEvidence: number;
}

export interface ClassPerformanceOverview {
  readonly assessedTopicCount: number;
  readonly strongCount: number;
  readonly proficientCount: number;
  readonly developingCount: number;
  readonly weakCount: number;
  readonly insufficientDataCount: number;
}

export type AttentionTier = 'HIGH' | 'MEDIUM';

export interface StudentAttentionEntry {
  readonly studentId: string;
  readonly weakTopicCount: number;
  readonly developingTopicCount: number;
  readonly highEvidenceWeakTopicCount: number;
  readonly attentionTier: AttentionTier;
}

export interface ClassPerformanceIntelligenceResult {
  readonly overview: ClassPerformanceOverview;
  readonly subjects: readonly ClassSubjectIntelligenceEntry[];
  readonly strongAreas: readonly ClassStrongAreaEntry[];
  readonly focusAreas: readonly ClassFocusAreaEntry[];
  readonly studentsNeedingAttention: readonly StudentAttentionEntry[];
}

/**
 * Determines a student's deterministic attention tier from their own
 * evidence-backed WEAK/DEVELOPING topic counts within this class. Purely
 * threshold-based — not a probability or risk score. Returns null when the
 * student meets no tier (i.e. does not need to appear on the list at all).
 */
function attentionTierFor(
  weakTopicCount: number,
  developingTopicCount: number,
  highEvidenceWeakTopicCount: number,
): AttentionTier | null {
  if (
    highEvidenceWeakTopicCount >=
    STUDENT_ATTENTION_TIER.HIGH_MIN_HIGH_EVIDENCE_WEAK_TOPICS
  ) {
    return 'HIGH';
  }

  const totalWeakOrDeveloping = weakTopicCount + developingTopicCount;

  if (
    highEvidenceWeakTopicCount >=
      STUDENT_ATTENTION_TIER.MEDIUM_MIN_HIGH_EVIDENCE_WEAK_TOPICS &&
    totalWeakOrDeveloping >=
      STUDENT_ATTENTION_TIER.MEDIUM_MIN_TOTAL_WEAK_OR_DEVELOPING_WITH_HIGH_EVIDENCE_WEAK
  ) {
    return 'MEDIUM';
  }

  if (
    totalWeakOrDeveloping >=
    STUDENT_ATTENTION_TIER.MEDIUM_MIN_TOTAL_WEAK_OR_DEVELOPING_WITHOUT_HIGH_EVIDENCE_WEAK
  ) {
    return 'MEDIUM';
  }

  return null;
}

/**
 * Builds the full Class Performance Intelligence rollup from flattened,
 * class-wide evidence rows. Class/subject/topic classification pools EVERY
 * student's rows together (mark-weighted, never an average of individual
 * student percentages) using the same classifyPooledRows/deriveTrend
 * functions the student pipeline uses. Students Needing Attention is
 * computed separately, per student, from that same student's OWN rows
 * within this class — never from the pooled class numbers.
 */
export function calculateClassPerformanceIntelligence(
  rows: readonly ClassTimestampedTopicEvidenceRow[],
): ClassPerformanceIntelligenceResult {
  interface TopicGroup {
    subjectId: string;
    subjectName: string;
    topicId: string;
    topicName: string;
    rows: ClassTimestampedTopicEvidenceRow[];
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

  const topicResults: ClassTopicIntelligenceEntry[] = Array.from(
    topicGroups.values(),
  ).map((group) => {
    const { performance, classification, evidenceStrength } =
      classifyPooledRows(group.rows);
    const trend = deriveTrend(group.rows);
    const studentsWithEvidence = new Set(group.rows.map((r) => r.studentId))
      .size;

    return {
      subjectId: group.subjectId,
      subjectName: group.subjectName,
      topicId: group.topicId,
      topicName: group.topicName,
      performance,
      classification,
      evidenceStrength,
      trend,
      studentsWithEvidence,
    };
  });

  const subjectIds = Array.from(new Set(topicResults.map((t) => t.subjectId)));

  const subjects: ClassSubjectIntelligenceEntry[] = subjectIds.map(
    (subjectId) => {
      const subjectTopics = topicResults
        .filter((t) => t.subjectId === subjectId)
        .slice()
        .sort((a, b) => a.topicName.localeCompare(b.topicName));

      const subjectRows = rows.filter((r) => r.subjectId === subjectId);
      const { performance, classification, evidenceStrength } =
        classifyPooledRows(subjectRows);
      const trend = deriveTrend(subjectRows);
      const studentsWithEvidence = new Set(subjectRows.map((r) => r.studentId))
        .size;

      return {
        subjectId,
        subjectName: subjectTopics[0].subjectName,
        performance,
        classification,
        evidenceStrength,
        trend,
        studentsWithEvidence,
        topics: subjectTopics,
      };
    },
  );

  subjects.sort((a, b) => a.subjectName.localeCompare(b.subjectName));

  const overview: ClassPerformanceOverview = {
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

  const strongAreas: ClassStrongAreaEntry[] = topicResults
    .filter(
      (
        t,
      ): t is ClassTopicIntelligenceEntry & {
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
      studentsWithEvidence: t.studentsWithEvidence,
    }));

  const focusAreas: ClassFocusAreaEntry[] = topicResults
    .filter(
      (
        t,
      ): t is ClassTopicIntelligenceEntry & {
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
      priority:
        t.classification === 'WEAK' ? ('HIGH' as const) : ('MEDIUM' as const),
      studentsWithEvidence: t.studentsWithEvidence,
    }));

  // Students Needing Attention — per-student classification, computed
  // independently of the pooled class numbers above by grouping rows first
  // by studentId, then by topicId within that student.
  const rowsByStudent = new Map<string, ClassTimestampedTopicEvidenceRow[]>();
  for (const row of rows) {
    const existing = rowsByStudent.get(row.studentId) ?? [];
    existing.push(row);
    rowsByStudent.set(row.studentId, existing);
  }

  const studentsNeedingAttention: StudentAttentionEntry[] = [];

  for (const [studentId, studentRows] of rowsByStudent) {
    const studentTopicGroups = new Map<
      string,
      ClassTimestampedTopicEvidenceRow[]
    >();
    for (const row of studentRows) {
      const existing = studentTopicGroups.get(row.topicId) ?? [];
      existing.push(row);
      studentTopicGroups.set(row.topicId, existing);
    }

    let weakTopicCount = 0;
    let developingTopicCount = 0;
    let highEvidenceWeakTopicCount = 0;

    for (const topicRows of studentTopicGroups.values()) {
      const { classification, evidenceStrength } =
        classifyPooledRows(topicRows);
      if (classification === 'WEAK') {
        weakTopicCount += 1;
        if (evidenceStrength === 'HIGH') {
          highEvidenceWeakTopicCount += 1;
        }
      } else if (classification === 'DEVELOPING') {
        developingTopicCount += 1;
      }
    }

    const attentionTier = attentionTierFor(
      weakTopicCount,
      developingTopicCount,
      highEvidenceWeakTopicCount,
    );

    if (attentionTier) {
      studentsNeedingAttention.push({
        studentId,
        weakTopicCount,
        developingTopicCount,
        highEvidenceWeakTopicCount,
        attentionTier,
      });
    }
  }

  studentsNeedingAttention.sort((a, b) => {
    if (a.attentionTier !== b.attentionTier) {
      return a.attentionTier === 'HIGH' ? -1 : 1;
    }
    if (a.highEvidenceWeakTopicCount !== b.highEvidenceWeakTopicCount) {
      return b.highEvidenceWeakTopicCount - a.highEvidenceWeakTopicCount;
    }
    if (a.weakTopicCount !== b.weakTopicCount) {
      return b.weakTopicCount - a.weakTopicCount;
    }
    if (a.developingTopicCount !== b.developingTopicCount) {
      return b.developingTopicCount - a.developingTopicCount;
    }
    return a.studentId.localeCompare(b.studentId);
  });

  return {
    overview,
    subjects,
    strongAreas,
    focusAreas,
    studentsNeedingAttention,
  };
}
