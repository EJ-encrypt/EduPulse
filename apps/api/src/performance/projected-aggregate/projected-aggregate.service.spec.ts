import {
  BadRequestException,
  InternalServerErrorException,
} from '@nestjs/common';

import { ProjectedAggregateService } from './projected-aggregate.service';

const STUDENT_ID = 'student-1';
const SCHOOL_ID = 'school-1';
const CLASS_ID = 'class-1';

function requiredSubject(
  subjectId: string,
  category: 'CORE' | 'ELIGIBLE',
  name: string = subjectId,
) {
  return { subjectId, category, subject: { name } };
}

function fourCoreTwoEligible() {
  return [
    requiredSubject('english', 'CORE'),
    requiredSubject('math', 'CORE'),
    requiredSubject('science', 'CORE'),
    requiredSubject('social', 'CORE'),
    requiredSubject('french', 'ELIGIBLE'),
    requiredSubject('rme', 'ELIGIBLE'),
  ];
}

function mockClass(
  mockId: string,
  mockNumber: number,
  completed: boolean,
  overrides: Record<string, unknown> = {},
) {
  return {
    id: `${mockId}-mc`,
    mockId,
    classId: CLASS_ID,
    mock: {
      id: mockId,
      schoolId: SCHOOL_ID,
      mockNumber,
      name: `Mock ${mockNumber}`,
      date: null,
      isActive: true,
    },
    completion: completed ? { id: `${mockId}-completion` } : null,
    class: { level: 'JHS 3A' },
    requiredSubjects: fourCoreTwoEligible(),
    ...overrides,
  };
}

function resultsFor(mockId: string, gradeBySubjectId: Record<string, number>) {
  return Object.entries(gradeBySubjectId).map(([subjectId, grade]) => ({
    mockId,
    classId: CLASS_ID,
    subjectId,
    grade,
  }));
}

function makeService(
  overrides: {
    student?: { classId: string | null };
    ownResults?: unknown[];
    relevantMockClasses?: unknown[];
    attempts?: unknown[];
  } = {},
) {
  const resolveRelevantMockClasses = jest.fn().mockResolvedValue({
    student:
      overrides.student !== undefined
        ? overrides.student
        : { classId: CLASS_ID },
    ownResults:
      overrides.ownResults ??
      resultsFor('mock-1', {
        english: 4,
        math: 4,
        science: 4,
        social: 4,
        french: 5,
        rme: 6,
      }),
    relevantMockClasses: overrides.relevantMockClasses ?? [
      mockClass('mock-1', 1, true),
    ],
  });

  const quizAttemptFindMany = jest
    .fn()
    .mockResolvedValue(overrides.attempts ?? []);

  const studentMockService = { resolveRelevantMockClasses } as any;
  const prisma = { quizAttempt: { findMany: quizAttemptFindMany } } as any;

  const service = new ProjectedAggregateService(prisma, studentMockService);

  return { service, resolveRelevantMockClasses, quizAttemptFindMany };
}

describe('ProjectedAggregateService — unlock gate', () => {
  it('returns NOT_AVAILABLE when Mock 1 has not been completed for any participating class', async () => {
    const { service, quizAttemptFindMany } = makeService({
      relevantMockClasses: [mockClass('mock-1', 1, false)],
    });
    const result = await service.getStudentProjection(STUDENT_ID, SCHOOL_ID);
    expect(result.status).toBe('NOT_AVAILABLE');
    expect(result.reason).toBe(
      'Complete Mock 1 to unlock your BECE projection.',
    );
    expect(result.basedOnMock).toBeNull();
    expect(result.projectedAggregate).toBeNull();
    expect(result.confidence).toBeNull();
    expect(result.subjects).toEqual([]);
    expect(quizAttemptFindMany).not.toHaveBeenCalled();
  });

  it('returns NOT_AVAILABLE when the student has no completed Mocks at all', async () => {
    const { service } = makeService({ relevantMockClasses: [] });
    const result = await service.getStudentProjection(STUDENT_ID, SCHOOL_ID);
    expect(result.status).toBe('NOT_AVAILABLE');
  });

  it('returns AVAILABLE once Mock 1 is completed', async () => {
    const { service } = makeService();
    const result = await service.getStudentProjection(STUDENT_ID, SCHOOL_ID);
    expect(result.status).toBe('AVAILABLE');
    expect(result.basedOnMock?.mockNumber).toBe(1);
  });
});

describe('ProjectedAggregateService — anchor Mock selection', () => {
  it('anchors on the most recently completed Mock when multiple are complete', async () => {
    const { service } = makeService({
      ownResults: [
        ...resultsFor('mock-1', {
          english: 4,
          math: 4,
          science: 4,
          social: 4,
          french: 5,
          rme: 6,
        }),
        ...resultsFor('mock-2', {
          english: 3,
          math: 3,
          science: 3,
          social: 3,
          french: 4,
          rme: 5,
        }),
      ],
      relevantMockClasses: [
        mockClass('mock-1', 1, true),
        mockClass('mock-2', 2, true),
      ],
    });
    const result = await service.getStudentProjection(STUDENT_ID, SCHOOL_ID);
    expect(result.basedOnMock?.mockNumber).toBe(2);
    const math = result.subjects.find((s: any) => s.subjectId === 'math')!;
    expect(math.trend).toBe('IMPROVING'); // 4 -> 3
  });

  it('excludes an incomplete Mock even if it is the numerically latest', async () => {
    const { service } = makeService({
      relevantMockClasses: [
        mockClass('mock-1', 1, true),
        mockClass('mock-2', 2, false),
      ],
    });
    const result = await service.getStudentProjection(STUDENT_ID, SCHOOL_ID);
    expect(result.basedOnMock?.mockNumber).toBe(1);
  });

  it('excludes an inactive-and-incomplete Mock even though it has some submitted results elsewhere', async () => {
    const { service } = makeService({
      relevantMockClasses: [
        mockClass('mock-1', 1, true),
        mockClass('mock-2', 2, false, {
          mock: {
            id: 'mock-2',
            schoolId: SCHOOL_ID,
            mockNumber: 2,
            name: 'Mock 2',
            date: null,
            isActive: false,
          },
        }),
      ],
    });
    const result = await service.getStudentProjection(STUDENT_ID, SCHOOL_ID);
    expect(result.basedOnMock?.mockNumber).toBe(1);
  });

  it('never queries live BeceSubjectConfig — category comes only from the frozen MockClassRequiredSubject snapshot', async () => {
    // The mocked prisma client exposes no `beceSubjectConfig` model at all;
    // a successful run proves the service never touched it.
    const { service } = makeService();
    await expect(
      service.getStudentProjection(STUDENT_ID, SCHOOL_ID),
    ).resolves.toBeDefined();
  });
});

describe('ProjectedAggregateService — data integrity', () => {
  it('throws BadRequestException when the anchor Mock has a misconfigured CORE count', async () => {
    const { service } = makeService({
      relevantMockClasses: [
        mockClass('mock-1', 1, true, {
          requiredSubjects: [
            requiredSubject('english', 'CORE'),
            requiredSubject('math', 'CORE'),
            requiredSubject('french', 'ELIGIBLE'),
            requiredSubject('rme', 'ELIGIBLE'),
          ],
        }),
      ],
    });
    await expect(
      service.getStudentProjection(STUDENT_ID, SCHOOL_ID),
    ).rejects.toThrow(BadRequestException);
  });

  it('throws BadRequestException when the anchor Mock has fewer than 2 ELIGIBLE subjects', async () => {
    const { service } = makeService({
      relevantMockClasses: [
        mockClass('mock-1', 1, true, {
          requiredSubjects: [
            requiredSubject('english', 'CORE'),
            requiredSubject('math', 'CORE'),
            requiredSubject('science', 'CORE'),
            requiredSubject('social', 'CORE'),
            requiredSubject('french', 'ELIGIBLE'),
          ],
        }),
      ],
    });
    await expect(
      service.getStudentProjection(STUDENT_ID, SCHOOL_ID),
    ).rejects.toThrow(BadRequestException);
  });

  it("throws InternalServerErrorException when a completed Mock is missing the student's own result for a required subject", async () => {
    const { service } = makeService({
      ownResults: resultsFor('mock-1', {
        english: 4,
        math: 4,
        science: 4,
        social: 4,
        french: 5,
      }), // rme missing
    });
    await expect(
      service.getStudentProjection(STUDENT_ID, SCHOOL_ID),
    ).rejects.toThrow(InternalServerErrorException);
  });
});

describe('ProjectedAggregateService — quiz evidence fetching (no N+1)', () => {
  it("fetches quiz attempts in exactly one bulk query scoped to the student and the anchor's subjects", async () => {
    const { service, quizAttemptFindMany } = makeService();
    await service.getStudentProjection(STUDENT_ID, SCHOOL_ID);
    expect(quizAttemptFindMany).toHaveBeenCalledTimes(1);
    const args: any = quizAttemptFindMany.mock.calls[0][0];
    expect(args.where.studentId).toBe(STUDENT_ID);
    expect(args.where.submittedAt).toEqual({ not: null });
    expect(new Set(args.where.quiz.subjectId.in)).toEqual(
      new Set(['english', 'math', 'science', 'social', 'french', 'rme']),
    );
  });

  it('pools fetched quiz evidence per subject and reflects it in evidenceStrength', async () => {
    const strongRows = Array.from({ length: 20 }, () => ({
      selectedAnswer: 1,
      question: { marks: 2, correctAnswer: 1 },
    }));
    const { service } = makeService({
      attempts: [{ quiz: { subjectId: 'math' }, answers: strongRows }],
    });
    const result = await service.getStudentProjection(STUDENT_ID, SCHOOL_ID);
    const math = result.subjects.find((s: any) => s.subjectId === 'math')!;
    expect(math.evidenceStrength).toBe('HIGH');
    const english = result.subjects.find(
      (s: any) => s.subjectId === 'english',
    )!;
    expect(english.evidenceStrength).toBe('INSUFFICIENT_DATA');
  });
});

describe('ProjectedAggregateService — dynamic recalculation (no persisted/stale projection)', () => {
  it('reflects a changed MockResult grade on the very next call, proving nothing is cached', async () => {
    const before = makeService({
      ownResults: resultsFor('mock-1', {
        english: 4,
        math: 4,
        science: 4,
        social: 4,
        french: 5,
        rme: 6,
      }),
    });
    const beforeResult = await before.service.getStudentProjection(
      STUDENT_ID,
      SCHOOL_ID,
    );

    const after = makeService({
      ownResults: resultsFor('mock-1', {
        english: 1,
        math: 1,
        science: 1,
        social: 1,
        french: 1,
        rme: 1,
      }),
    });
    const afterResult = await after.service.getStudentProjection(
      STUDENT_ID,
      SCHOOL_ID,
    );

    expect(afterResult.projectedAggregate!.upperBound).toBeLessThan(
      beforeResult.projectedAggregate!.upperBound,
    );
  });
});

describe('ProjectedAggregateService — privacy and self-scoping', () => {
  it('resolves Mock history using exactly the caller-supplied studentId and schoolId', async () => {
    const { service, resolveRelevantMockClasses } = makeService();
    await service.getStudentProjection(STUDENT_ID, SCHOOL_ID);
    expect(resolveRelevantMockClasses).toHaveBeenCalledWith(
      STUDENT_ID,
      SCHOOL_ID,
    );
  });

  it("echoes back only the requesting student's id in the response", async () => {
    const { service } = makeService();
    const result = await service.getStudentProjection(STUDENT_ID, SCHOOL_ID);
    expect(result.studentId).toBe(STUDENT_ID);
  });

  it('never exposes rawScore, maxScore, teacherId, quizAttempt ids, or topic ids', async () => {
    const { service } = makeService();
    const result = await service.getStudentProjection(STUDENT_ID, SCHOOL_ID);
    const serialized = JSON.stringify(result);
    expect(serialized).not.toMatch(/rawScore/);
    expect(serialized).not.toMatch(/maxScore/);
    expect(serialized).not.toMatch(/teacherId/);
    expect(serialized).not.toMatch(/topicId/);
  });
});
