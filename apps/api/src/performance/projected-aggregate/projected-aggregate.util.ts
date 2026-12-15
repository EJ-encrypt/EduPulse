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

export type ProjectionTrend = 'IMPROVING' | 'STABLE' | 'DECLINING' | 'INSUFFICIENT_DATA';
export type ProjectionConfidence = 'LOW' | 'MODERATE' | 'HIGH';
export type ProjectionEvidenceStrength = 'INSUFFICIENT_DATA' | 'MODERATE' | 'HIGH';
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
  readonly projectedAggregate: { readonly lowerBound: number; readonly upperBound: number };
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

/**
 * Projects one subject's grade + range. The point estimate (projectedGrade)
 * moves at most one grade away from the latest completed-Mock grade, and
 * ONLY in the direction of a real, observed Mock-to-Mock trend — quiz/topic
 * evidence never shifts the point estimate, it only narrows or widens the
 * uncertainty band around it. This is the conservatism guarantee: a single
 * weak or strong quiz can never turn a Grade 8 into a Grade 2, or vice
 * versa, in one projection cycle.
 */
function projectSubjectGrade(
  subject: ProjectedSubjectInput,
): {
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

  const latestMockGrade = subject.mockHistory[subject.mockHistory.length - 1].grade;
  const trend = deriveTrend(subject.mockHistory);
  const evidenceStrength = deriveEvidenceStrength(subject.quizEvidence);

  let projectedGrade = latestMockGrade;

  if (trend === 'IMPROVING') {
    projectedGrade = clampGrade(latestMockGrade - PROJECTED_AGGREGATE_CONFIG.TREND_GRADE_NUDGE);
  } else if (trend === 'DECLINING') {
    projectedGrade = clampGrade(latestMockGrade + PROJECTED_AGGREGATE_CONFIG.TREND_GRADE_NUDGE);
  }

  const halfWidth =
    evidenceStrength === 'INSUFFICIENT_DATA'
      ? PROJECTED_AGGREGATE_CONFIG.RANGE_HALF_WIDTH_INSUFFICIENT_EVIDENCE
      : PROJECTED_AGGREGATE_CONFIG.RANGE_HALF_WIDTH_WITH_EVIDENCE;

  return {
    projectedGrade,
    gradeRange: {
      lowerBound: clampGrade(projectedGrade - halfWidth),
      upperBound: clampGrade(projectedGrade + halfWidth),
    },
    latestMockGrade,
    trend,
    evidenceStrength,
  };

}

/**
 * Overall confidence is evaluated only across the 6 subjects actually
 * selected into the aggregate (4 CORE + best 2 ELIGIBLE) — a strong
 * evidence signal in a non-selected Eligible subject should not inflate
 * confidence in a projection that doesn't use it.
 */
function deriveConfidence(
  selectedSix: readonly ProjectedSubjectResult[],
): ProjectionConfidence {

  const evidencedCount = selectedSix.filter(
    (s) => s.evidenceStrength !== 'INSUFFICIENT_DATA',
  ).length;

  const strongCount = selectedSix.filter(
    (s) => s.evidenceStrength === 'HIGH',
  ).length;

  const hasMultiMockTrend = selectedSix.some(
    (s) => s.trend !== 'INSUFFICIENT_DATA',
  );

  if (
    hasMultiMockTrend &&
    evidencedCount >= PROJECTED_AGGREGATE_CONFIG.HIGH_CONFIDENCE_MIN_EVIDENCED_SUBJECTS &&
    strongCount >= PROJECTED_AGGREGATE_CONFIG.HIGH_CONFIDENCE_MIN_STRONG_SUBJECTS
  ) {
    return 'HIGH';
  }

  if (evidencedCount <= PROJECTED_AGGREGATE_CONFIG.LOW_CONFIDENCE_MAX_EVIDENCED_SUBJECTS) {
    return 'LOW';
  }

  return 'MODERATE';

}

function explanationFor(confidence: ProjectionConfidence): string {

  switch (confidence) {

    case 'HIGH':
      return 'Your projection is based on strong Mock performance and consistent recent quiz/topic evidence across your subjects.';

    case 'MODERATE':
      return 'Your projection is based on Mock performance and recent quiz/topic performance.';

    case 'LOW':
    default:
      return 'Your projection is anchored by your latest Mock. More quiz evidence is needed for a stronger confidence level.';

  }

}

/**
 * Calculates the EduPulse Projected Aggregate.
 *
 * Methodology (deterministic, no ML, no opaque statistics):
 *  1. Each subject's projected grade anchors on its LATEST completed-Mock
 *     grade, nudged by at most one grade in the direction of genuine
 *     Mock-to-Mock trend (never nudged by quiz evidence directly).
 *  2. Each subject gets an uncertainty range around that point estimate —
 *     narrower when the subject has sufficient ongoing quiz/topic evidence,
 *     wider when it doesn't.
 *  3. The aggregate is built from exactly 4 CORE + the best 2 ELIGIBLE
 *     projected grades (selected once, by point estimate, and reused for
 *     both bounds) — never from an average of historical aggregate numbers.
 *  4. lowerBound = sum of the selected 6 subjects' range lower bounds
 *     (best plausible outcome); upperBound = sum of their range upper
 *     bounds (more conservative outcome). Both are guaranteed integers in
 *     [6, 54], and lowerBound <= upperBound always holds because each
 *     subject's own range lower bound never exceeds its upper bound.
 *  5. Confidence and the accompanying explanation are derived from how much
 *     of the selected 6 subjects' evidence is usable — never a fabricated
 *     statistical percentage.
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

  // Best two ELIGIBLE subjects by projected grade — same deterministic
  // tie-break as the Mock Aggregate engine (numerically smaller subjectId
  // wins a tie), selected once so the same pair anchors both bounds.
  const eligibleProjections = projections.filter(
    (p) => p.subject.category === 'ELIGIBLE',
  );

  const sortedEligible = [...eligibleProjections].sort((a, b) => {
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
    sortedEligible.slice(0, SELECTED_ELIGIBLE_COUNT).map((p) => p.subject.subjectId),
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
        subject.category === 'CORE' || selectedEligibleIds.has(subject.subjectId),
    }),
  );

  const selectedSix = subjectResults.filter((s) => s.selectedForAggregate);

  const lowerBound = selectedSix.reduce((sum, s) => sum + s.gradeRange.lowerBound, 0);
  const upperBound = selectedSix.reduce((sum, s) => sum + s.gradeRange.upperBound, 0);

  const confidence = deriveConfidence(selectedSix);

  return {
    studentId: input.studentId,
    classId: input.classId,
    anchorMock: input.anchorMock,
    projectedAggregate: { lowerBound, upperBound },
    confidence,
    explanation: explanationFor(confidence),
    subjects: subjectResults,
  };

}
