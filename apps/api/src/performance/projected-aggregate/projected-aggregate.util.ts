/**
 * Pure Projected Aggregate / Performance Intelligence calculation.
 *
 * This is an EduPulse projection, NOT an official WAEC/BECE/CSSPS result or
 * guarantee — see calculateProjectedAggregate's docstring for the exact
 * methodology. Framework-free: no Prisma, no NestJS. All Mock-history and
 * quiz-evidence data must already be resolved by the caller (from the
 * frozen MockClassRequiredSubject snapshot and submitted QuizAttempt/
 * StudentAnswer rows) — this module has no way to know, and must never be
 * given, live BeceSubjectConfig data for a historical Mock.
 */

import {
  PROJECTED_AGGREGATE_CONFIG,
  MOCK_GRADE_MIN,
  MOCK_GRADE_MAX,
  REQUIRED_CORE_COUNT,
  MIN_ELIGIBLE_COUNT,
  SELECTED_ELIGIBLE_COUNT,
} from './projected-aggregate.constants';

export type ProjectionTrend =
  'IMPROVING' | 'STABLE' | 'DECLINING' | 'INSUFFICIENT_DATA';
export type ProjectionConfidence = 'LOW' | 'MODERATE' | 'HIGH';
export type ProjectionEvidenceStrength =
  'INSUFFICIENT_DATA' | 'MODERATE' | 'HIGH';
export type ProjectionSubjectCategory = 'CORE' | 'ELIGIBLE';

export interface ProjectedSubjectMockHistoryEntry {
  readonly mockNumber: number;
  readonly grade: number;
}

export interface ProjectedSubjectQuizEvidence {
  // null when the subject-level evidence floor is not met — never a
  // fabricated 0.
  readonly percentage: number | null;
  readonly questionsAnswered: number;
  readonly marksAvailable: number;
}

export interface ProjectedSubjectInput {
  readonly subjectId: string;
  readonly subjectName: string;
  readonly category: ProjectionSubjectCategory;
  // Ascending by mockNumber, drawn only from completed Mocks, latest entry
  // last. Must contain at least one entry (the anchor Mock's own grade).
  readonly mockHistory: readonly ProjectedSubjectMockHistoryEntry[];
  readonly quizEvidence: ProjectedSubjectQuizEvidence | null;
}

export interface ProjectedAggregateAnchorMock {
  readonly mockId: string;
  readonly mockNumber: number;
  readonly name: string;
  readonly date: string | null;
}

export interface ProjectedAggregateInput {
  readonly studentId: string;
  readonly classId: string;
  readonly anchorMock: ProjectedAggregateAnchorMock;
  readonly subjects: readonly ProjectedSubjectInput[];
}

export interface ProjectedGradeRange {
  readonly lowerBound: number;
  readonly upperBound: number;
}

export interface ProjectedSubjectResult {
  readonly subjectId: string;
  readonly subjectName: string;
  readonly category: ProjectionSubjectCategory;
  readonly projectedGrade: number;
  readonly gradeRange: ProjectedGradeRange;
  readonly latestMockGrade: number;
  readonly trend: ProjectionTrend;
  readonly evidenceStrength: ProjectionEvidenceStrength;
  readonly selectedForAggregate: boolean;
}

export interface ProjectedAggregateResult {
  readonly studentId: string;
  readonly classId: string;
  readonly anchorMock: ProjectedAggregateAnchorMock;
  readonly projectedAggregate: {
    readonly lowerBound: number;
    readonly upperBound: number;
    readonly mostLikely: number;
  };
  // How many recent Mock aggregates the projection is built from.
  readonly mocksUsed: number;
  readonly confidence: ProjectionConfidence;
  readonly explanation: string;
  readonly subjects: readonly ProjectedSubjectResult[];
}

export interface SubjectEvidenceRow {
  readonly marks: number;
  readonly isCorrect: boolean;
}

function clampGrade(grade: number): number {
  return Math.min(MOCK_GRADE_MAX, Math.max(MOCK_GRADE_MIN, grade));
}

/**
 * Pools raw per-question evidence rows (already filtered to one subject's
 * submitted quiz attempts) into a subject-level evidence-floor check.
 * Unlike topic-performance's per-topic pooling, this deliberately does NOT
 * skip questions with no topic — a subject-level evidence signal doesn't
 * need topic classification, only "was this subject answered, and how
 * well." Returns `percentage: null` (never 0) when the floor isn't met.
 */
export function poolSubjectQuizEvidence(
  rows: readonly SubjectEvidenceRow[],
): ProjectedSubjectQuizEvidence {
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

  const floorMet =
    questionsAnswered >= PROJECTED_AGGREGATE_CONFIG.MIN_SUBJECT_QUESTIONS &&
    marksAvailable >= PROJECTED_AGGREGATE_CONFIG.MIN_SUBJECT_MARKS;

  return {
    percentage:
      floorMet && marksAvailable > 0
        ? Math.round((marksEarned / marksAvailable) * 10000) / 100
        : null,
    questionsAnswered,
    marksAvailable,
  };
}

/**
 * Trend is derived exclusively from genuine Mock-to-Mock grade movement —
 * never from quiz/topic evidence. Grades are inverse (1 = best, 9 = worst),
 * so a numerically smaller latest grade is IMPROVING. Requires at least two
 * completed-Mock data points; a single Mock (e.g. only Mock 1 complete) is
 * INSUFFICIENT_DATA — there is nothing to compare yet.
 */
function deriveTrend(
  mockHistory: readonly ProjectedSubjectMockHistoryEntry[],
): ProjectionTrend {
  if (mockHistory.length < 2) {
    return 'INSUFFICIENT_DATA';
  }

  const latest = mockHistory[mockHistory.length - 1].grade;
  const previous = mockHistory[mockHistory.length - 2].grade;

  if (latest < previous) {
    return 'IMPROVING';
  }

  if (latest > previous) {
    return 'DECLINING';
  }

  return 'STABLE';
}

function deriveEvidenceStrength(
  quizEvidence: ProjectedSubjectQuizEvidence | null,
): ProjectionEvidenceStrength {
  if (!quizEvidence || quizEvidence.percentage === null) {
    return 'INSUFFICIENT_DATA';
  }

  const highQuestionEvidence =
    quizEvidence.questionsAnswered >=
    PROJECTED_AGGREGATE_CONFIG.MIN_SUBJECT_QUESTIONS *
      PROJECTED_AGGREGATE_CONFIG.HIGH_EVIDENCE_QUESTIONS_MULTIPLIER;

  const highMarkEvidence =
    quizEvidence.marksAvailable >=
    PROJECTED_AGGREGATE_CONFIG.MIN_SUBJECT_MARKS *
      PROJECTED_AGGREGATE_CONFIG.HIGH_EVIDENCE_MARKS_MULTIPLIER;

  return highQuestionEvidence && highMarkEvidence ? 'HIGH' : 'MODERATE';
}

/** Weighted average that counts recent values more: weights 1, 2, 3, ... */
function recencyWeightedAverage(values: readonly number[]): number {
  let total = 0;
  let weights = 0;
  values.forEach((value, i) => {
    total += value * (i + 1);
    weights += i + 1;
  });
  return total / weights;
}

/**
 * Projects one subject's grade + range from its recent Mock grades.
 *  - One Mock: the projection is that grade, with no range.
 *  - Two or more: the range runs from the best to the worst of the last
 *    RECENT_MOCKS_WINDOW grades, and the projected (most likely) grade is a
 *    recency-weighted average of them, so the latest Mock counts most.
 * Quiz evidence never moves the projection; it is reported for context only.
 */
function projectSubjectGrade(subject: ProjectedSubjectInput): {
  projectedGrade: number;
  gradeRange: ProjectedGradeRange;
  latestMockGrade: number;
  trend: ProjectionTrend;
  evidenceStrength: ProjectionEvidenceStrength;
} {
  if (subject.mockHistory.length === 0) {
    throw new Error(
      `Cannot project subject "${subject.subjectName}" with no completed-Mock grade history`,
    );
  }

  const recent = subject.mockHistory
    .slice(-PROJECTED_AGGREGATE_CONFIG.RECENT_MOCKS_WINDOW)
    .map((h) => h.grade);
  const latestMockGrade = recent[recent.length - 1];

  return {
    projectedGrade: clampGrade(Math.round(recencyWeightedAverage(recent))),
    gradeRange: {
      lowerBound: clampGrade(Math.min(...recent)),
      upperBound: clampGrade(Math.max(...recent)),
    },
    latestMockGrade,
    trend: deriveTrend(subject.mockHistory),
    evidenceStrength: deriveEvidenceStrength(subject.quizEvidence),
  };
}

/** 4 CORE + best 2 ELIGIBLE grades, or null when the set is incomplete. */
function aggregateOf(
  grades: readonly { category: ProjectionSubjectCategory; grade: number }[],
): number | null {
  const core = grades.filter((g) => g.category === 'CORE').map((g) => g.grade);
  const eligible = grades
    .filter((g) => g.category === 'ELIGIBLE')
    .map((g) => g.grade)
    .sort((a, b) => a - b);
  if (
    core.length !== REQUIRED_CORE_COUNT ||
    eligible.length < SELECTED_ELIGIBLE_COUNT
  ) {
    return null;
  }
  return [...core, ...eligible.slice(0, SELECTED_ELIGIBLE_COUNT)].reduce(
    (a, b) => a + b,
    0,
  );
}

/**
 * The student's actual aggregate in each completed Mock up to the anchor,
 * oldest first, rebuilt from the per-subject grade histories. Mocks where
 * the student lacks a full 4 CORE + 2 ELIGIBLE set are skipped.
 */
function mockAggregates(input: ProjectedAggregateInput): number[] {
  const mockNumbers = new Set<number>();
  for (const subject of input.subjects) {
    for (const entry of subject.mockHistory) {
      if (entry.mockNumber <= input.anchorMock.mockNumber)
        mockNumbers.add(entry.mockNumber);
    }
  }
  const result: number[] = [];
  for (const mockNumber of [...mockNumbers].sort((a, b) => a - b)) {
    const grades = input.subjects.flatMap((subject) => {
      const entry = subject.mockHistory.find(
        (h) => h.mockNumber === mockNumber,
      );
      return entry ? [{ category: subject.category, grade: entry.grade }] : [];
    });
    const aggregate = aggregateOf(grades);
    if (aggregate !== null) result.push(aggregate);
  }
  return result;
}

/**
 * Confidence reflects how many Mocks the projection rests on and how
 * consistent they were: one Mock is LOW, two are MODERATE, and three or
 * more are HIGH when their aggregates stay within a narrow spread.
 */
function deriveConfidence(
  recentAggregates: readonly number[],
): ProjectionConfidence {
  if (recentAggregates.length <= 1) return 'LOW';
  if (recentAggregates.length === 2) return 'MODERATE';
  const spread = Math.max(...recentAggregates) - Math.min(...recentAggregates);
  return spread <= PROJECTED_AGGREGATE_CONFIG.HIGH_CONFIDENCE_MAX_SPREAD
    ? 'HIGH'
    : 'MODERATE';
}

function explanationFor(mocksUsed: number): string {
  if (mocksUsed <= 1) {
    return 'Your projection is your latest Mock aggregate. Once another Mock is recorded, it becomes a range from your best to your worst recent Mock.';
  }
  return `Your projection uses your last ${mocksUsed} Mocks: the range runs from your best to your worst of them, and the most likely value counts your latest Mock the most.`;
}

/**
 * Calculates the EduPulse Projected Aggregate.
 *
 * Methodology (deterministic and explainable):
 *  1. Take the student's actual aggregate (4 CORE + best 2 ELIGIBLE) in each
 *     completed Mock up to the anchor, and keep the last RECENT_MOCKS_WINDOW.
 *  2. With one Mock, the projection is that aggregate (lower = upper).
 *  3. With two or more, lowerBound is the best (smallest) and upperBound the
 *     worst (largest) of those aggregates, and mostLikely is their
 *     recency-weighted average (weights 1, 2, 3), rounded.
 *  4. Each subject is projected the same way from its own Mock grades, so
 *     students can see which subjects move their aggregate.
 *  5. Confidence grows with the number of Mocks and their consistency.
 */
export function calculateProjectedAggregate(
  input: ProjectedAggregateInput,
): ProjectedAggregateResult {
  const core = input.subjects.filter((s) => s.category === 'CORE');
  const eligible = input.subjects.filter((s) => s.category === 'ELIGIBLE');

  if (core.length !== REQUIRED_CORE_COUNT) {
    throw new Error(
      `Projected Aggregate requires exactly ${REQUIRED_CORE_COUNT} CORE subjects, found ${core.length}`,
    );
  }

  if (eligible.length < MIN_ELIGIBLE_COUNT) {
    throw new Error(
      `Projected Aggregate requires at least ${MIN_ELIGIBLE_COUNT} ELIGIBLE subjects, found ${eligible.length}`,
    );
  }

  const projections = input.subjects.map((subject) => ({
    subject,
    projection: projectSubjectGrade(subject),
  }));

  // Best two ELIGIBLE subjects by projected grade (smaller subjectId wins a tie).
  const sortedEligible = projections
    .filter((p) => p.subject.category === 'ELIGIBLE')
    .sort((a, b) => {
      if (a.projection.projectedGrade !== b.projection.projectedGrade) {
        return a.projection.projectedGrade - b.projection.projectedGrade;
      }
      return a.subject.subjectId < b.subject.subjectId
        ? -1
        : a.subject.subjectId > b.subject.subjectId
          ? 1
          : 0;
    });

  const selectedEligibleIds = new Set(
    sortedEligible
      .slice(0, SELECTED_ELIGIBLE_COUNT)
      .map((p) => p.subject.subjectId),
  );

  const subjectResults: ProjectedSubjectResult[] = projections.map(
    ({ subject, projection }) => ({
      subjectId: subject.subjectId,
      subjectName: subject.subjectName,
      category: subject.category,
      projectedGrade: projection.projectedGrade,
      gradeRange: projection.gradeRange,
      latestMockGrade: projection.latestMockGrade,
      trend: projection.trend,
      evidenceStrength: projection.evidenceStrength,
      selectedForAggregate:
        subject.category === 'CORE' ||
        selectedEligibleIds.has(subject.subjectId),
    }),
  );

  let recentAggregates = mockAggregates(input).slice(
    -PROJECTED_AGGREGATE_CONFIG.RECENT_MOCKS_WINDOW,
  );
  if (recentAggregates.length === 0) {
    // Defensive: should not happen, as the anchor Mock always has a full set.
    recentAggregates = [
      subjectResults
        .filter((s) => s.selectedForAggregate)
        .reduce((sum, s) => sum + s.projectedGrade, 0),
    ];
  }

  const lowerBound = Math.min(...recentAggregates);
  const upperBound = Math.max(...recentAggregates);
  const mostLikely = Math.min(
    upperBound,
    Math.max(lowerBound, Math.round(recencyWeightedAverage(recentAggregates))),
  );

  return {
    studentId: input.studentId,
    classId: input.classId,
    anchorMock: input.anchorMock,
    projectedAggregate: { lowerBound, upperBound, mostLikely },
    mocksUsed: recentAggregates.length,
    confidence: deriveConfidence(recentAggregates),
    explanation: explanationFor(recentAggregates.length),
    subjects: subjectResults,
  };
}
