/**
 * Pure Mock Aggregate calculation.
 *
 * EduPulse Mock Aggregate = 4 CORE grades + best 2 ELIGIBLE grades, mirroring
 * the GES/CSSPS BECE placement-aggregate methodology (see the BECE Pulse
 * Aggregate Engine Diagnosis) — this is NOT an official WAEC/CSSPS aggregate
 * calculation, only an EduPulse-internal Mock number modelled on that shape.
 * Lower grade numbers are better (Grade 1 = best, Grade 9 = worst), so
 * "best" means numerically smallest.
 *
 * Framework-free: no Prisma, no NestJS. All subject/category/grade data must
 * already be resolved by the caller from the frozen MockClassRequiredSubject
 * snapshot for the relevant Mock/Class — this function has no way to know,
 * and must never be given, live BeceSubjectConfig data.
 */

export type MockAggregateSubjectCategory = 'CORE' | 'ELIGIBLE';

export interface MockAggregateSubjectInput {
  readonly subjectId: string;
  readonly subjectName: string;
  readonly category: MockAggregateSubjectCategory;
  readonly grade: number;
}

export interface MockAggregateInput {
  readonly mockId: string;
  readonly classId: string;
  readonly studentId: string;
  readonly subjects: readonly MockAggregateSubjectInput[];
}

export interface MockAggregateCoreEntry {
  readonly subjectId: string;
  readonly subjectName: string;
  readonly grade: number;
}

export interface MockAggregateEligibleEntry extends MockAggregateCoreEntry {
  readonly selected: boolean;
}

export interface MockAggregateResult {
  readonly mockId: string;
  readonly classId: string;
  readonly studentId: string;
  readonly aggregate: number;
  readonly core: MockAggregateCoreEntry[];
  readonly eligible: MockAggregateEligibleEntry[];
}

const REQUIRED_CORE_COUNT = 4;
const MIN_ELIGIBLE_COUNT = 2;
const SELECTED_ELIGIBLE_COUNT = 2;

/**
 * Calculates the EduPulse Mock Aggregate from an already-normalized,
 * already-frozen set of subject grades.
 *
 * Requires exactly 4 CORE subjects and at least 2 ELIGIBLE subjects — never
 * adapts to a different count, and never invents a fallback aggregate.
 * Throws a plain Error for any structurally invalid input (this is a
 * defensive backstop: the caller — MockAggregateService — is expected to
 * validate the frozen subject-count configuration and result completeness
 * before ever calling this function, exactly as mock-result.service.ts
 * already validates before calling rawScoreToGrade).
 */
export function calculateMockAggregate(
  input: MockAggregateInput,
): MockAggregateResult {
  const core = input.subjects.filter((subject) => subject.category === 'CORE');
  const eligible = input.subjects.filter(
    (subject) => subject.category === 'ELIGIBLE',
  );

  if (core.length !== REQUIRED_CORE_COUNT) {
    throw new Error(
      `Mock Aggregate requires exactly ${REQUIRED_CORE_COUNT} CORE subjects, found ${core.length}`,
    );
  }

  if (eligible.length < MIN_ELIGIBLE_COUNT) {
    throw new Error(
      `Mock Aggregate requires at least ${MIN_ELIGIBLE_COUNT} ELIGIBLE subjects, found ${eligible.length}`,
    );
  }

  for (const subject of input.subjects) {
    if (
      !Number.isInteger(subject.grade) ||
      subject.grade < 1 ||
      subject.grade > 9
    ) {
      throw new Error(
        `Invalid grade ${subject.grade} for subject ${subject.subjectId}; grade must be an integer from 1 to 9`,
      );
    }
  }

  // Sort a copy — never mutate the caller's array. Primary key: grade
  // ascending (numerically smallest = best). Secondary key: subjectId
  // ascending — purely for deterministic, reproducible output when grades
  // tie at the selection boundary; it carries no academic meaning.
  const sortedEligible = [...eligible].sort((a, b) => {
    if (a.grade !== b.grade) {
      return a.grade - b.grade;
    }
    return a.subjectId < b.subjectId ? -1 : a.subjectId > b.subjectId ? 1 : 0;
  });

  const selectedSubjectIds = new Set(
    sortedEligible
      .slice(0, SELECTED_ELIGIBLE_COUNT)
      .map((subject) => subject.subjectId),
  );

  const coreSum = core.reduce((sum, subject) => sum + subject.grade, 0);

  const selectedEligibleSum = sortedEligible
    .slice(0, SELECTED_ELIGIBLE_COUNT)
    .reduce((sum, subject) => sum + subject.grade, 0);

  return {
    mockId: input.mockId,
    classId: input.classId,
    studentId: input.studentId,
    aggregate: coreSum + selectedEligibleSum,

    core: core.map((subject) => ({
      subjectId: subject.subjectId,
      subjectName: subject.subjectName,
      grade: subject.grade,
    })),

    eligible: eligible.map((subject) => ({
      subjectId: subject.subjectId,
      subjectName: subject.subjectName,
      grade: subject.grade,
      selected: selectedSubjectIds.has(subject.subjectId),
    })),
  };
}
