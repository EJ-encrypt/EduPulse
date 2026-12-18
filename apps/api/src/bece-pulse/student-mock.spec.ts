import {
  BadRequestException,
  ConflictException,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';

import { StudentMockService } from './student-mock.service';

const STUDENT_ID = 'student-1';
const SCHOOL_ID = 'school-1';
const CLASS_ID = 'class-1';
const OTHER_CLASS_ID = 'class-2';
const MOCK_ID = 'mock-1';
const MOCK_CLASS_ID = 'mockclass-1';

function requiredSubject(
  subjectId: string,
  category: 'CORE' | 'ELIGIBLE',
  name: string = subjectId,
) {
  return {
    mockClassId: MOCK_CLASS_ID,
    subjectId,
    category,
    subject: { id: subjectId, name },
  };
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

function resultRow(
  mockId: string,
  classId: string,
  subjectId: string,
  grade: number | null,
  overrides: Record<string, unknown> = {},
) {
  return {
    mockId,
    studentId: STUDENT_ID,
    subjectId,
    classId,
    teacherId: 'teacher-x',
    rawScore: 0,
    maxScore: 100,
    grade,
    ...overrides,
  };
}

function resultsFor(
  mockId: string,
  classId: string,
  gradeBySubjectId: Record<string, number>,
) {
  return Object.entries(gradeBySubjectId).map(([subjectId, grade]) =>
    resultRow(mockId, classId, subjectId, grade),
  );
}

function makeService(
  overrides: {
    student?: unknown;
    ownResults?: unknown[];
    mockClasses?: unknown[];
    mockInSchool?: unknown;
    mockClass?: unknown;
  } = {},
) {
  const userFindFirst = jest
    .fn()
    .mockResolvedValue(
      overrides.student !== undefined
        ? overrides.student
        : { classId: CLASS_ID },
    );

  const mockResultFindMany = jest.fn().mockResolvedValue(
    overrides.ownResults ??
      resultsFor(MOCK_ID, CLASS_ID, {
        english: 2,
        math: 3,
        science: 2,
        social: 1,
        french: 4,
        rme: 6,
      }),
  );

  const mockClassFindMany = jest.fn().mockResolvedValue(
    overrides.mockClasses ?? [
      {
        id: MOCK_CLASS_ID,
        mockId: MOCK_ID,
        classId: CLASS_ID,
        mock: {
          id: MOCK_ID,
          schoolId: SCHOOL_ID,
          mockNumber: 1,
          name: 'Mock 1',
          date: null,
          isActive: true,
        },
        completion: { id: 'completion-1' },
        class: { level: 'JHS 3A' },
        requiredSubjects: fourCoreTwoEligible(),
      },
    ],
  );

  const mockFindFirst = jest.fn().mockResolvedValue(
    overrides.mockInSchool !== undefined
      ? overrides.mockInSchool
      : {
          id: MOCK_ID,
          schoolId: SCHOOL_ID,
          mockNumber: 1,
          name: 'Mock 1',
          date: null,
          isActive: true,
        },
  );

  const mockClassFindUnique = jest.fn().mockResolvedValue(
    overrides.mockClass !== undefined
      ? overrides.mockClass
      : {
          id: MOCK_CLASS_ID,
          mockId: MOCK_ID,
          classId: CLASS_ID,
          completion: { id: 'completion-1' },
          class: { level: 'JHS 3A' },
          requiredSubjects: fourCoreTwoEligible(),
        },
  );

  const prisma = {
    user: { findFirst: userFindFirst },
    mockResult: { findMany: mockResultFindMany },
    mockClass: { findMany: mockClassFindMany, findUnique: mockClassFindUnique },
    mock: { findFirst: mockFindFirst },
  };

  const service = new StudentMockService(prisma as any);

  return {
    service,
    prisma,
    userFindFirst,
    mockResultFindMany,
    mockClassFindMany,
    mockFindFirst,
    mockClassFindUnique,
  };
}

describe('StudentMockService.getStudentMockList', () => {
  it('throws NotFoundException when the student does not exist in the requesting school', async () => {
    const { service } = makeService({ student: null });
    await expect(
      service.getStudentMockList(STUDENT_ID, SCHOOL_ID),
    ).rejects.toThrow(NotFoundException);
  });

  it('scopes the student lookup by id, schoolId and role', async () => {
    const { service, userFindFirst } = makeService();
    await service.getStudentMockList(STUDENT_ID, SCHOOL_ID);
    expect(userFindFirst).toHaveBeenCalledWith({
      where: { id: STUDENT_ID, schoolId: SCHOOL_ID, role: 'STUDENT' },
      select: { classId: true },
    });
  });

  it('returns an empty list without querying MockClass when the student has no current class and no own results', async () => {
    const { service, mockClassFindMany } = makeService({
      student: { classId: null },
      ownResults: [],
    });
    const result = await service.getStudentMockList(STUDENT_ID, SCHOOL_ID);
    expect(result).toEqual({ mocks: [] });
    expect(mockClassFindMany).not.toHaveBeenCalled();
  });

  it('scopes the MockClass query to the requesting school', async () => {
    const { service, mockClassFindMany } = makeService();
    await service.getStudentMockList(STUDENT_ID, SCHOOL_ID);
    const args: any = mockClassFindMany.mock.calls[0][0];
    expect(args.where.mock).toEqual({ schoolId: SCHOOL_ID });
  });

  it('includes a pending Mock in the current class even with zero own results', async () => {
    const { service } = makeService({
      ownResults: [],
      mockClasses: [
        {
          id: MOCK_CLASS_ID,
          mockId: MOCK_ID,
          classId: CLASS_ID,
          mock: {
            id: MOCK_ID,
            schoolId: SCHOOL_ID,
            mockNumber: 2,
            name: 'Mock 2',
            date: null,
            isActive: true,
          },
          completion: null,
          class: { level: 'JHS 3A' },
          requiredSubjects: fourCoreTwoEligible(),
        },
      ],
    });
    const result = await service.getStudentMockList(STUDENT_ID, SCHOOL_ID);
    expect(result.mocks).toEqual([
      expect.objectContaining({
        mockId: MOCK_ID,
        finalized: false,
        aggregate: null,
      }),
    ]);
  });

  it('computes the aggregate for a finalized Mock in the current class', async () => {
    const { service } = makeService({
      ownResults: resultsFor(MOCK_ID, CLASS_ID, {
        english: 2,
        math: 3,
        science: 2,
        social: 1,
        french: 4,
        rme: 6,
      }),
    });
    const result = await service.getStudentMockList(STUDENT_ID, SCHOOL_ID);
    expect(result.mocks[0].finalized).toBe(true);
    expect(result.mocks[0].aggregate).toBe(18); // core(2+3+2+1=8) + best2 eligible(4+6=10) = 18
  });

  it('includes a historical Mock from a class the student has since left', async () => {
    const historicalMockId = 'mock-old';
    const { service } = makeService({
      ownResults: resultsFor(historicalMockId, OTHER_CLASS_ID, {
        english: 3,
        math: 3,
        science: 3,
        social: 3,
        french: 5,
        rme: 7,
      }),
      mockClasses: [
        {
          id: 'mockclass-old',
          mockId: historicalMockId,
          classId: OTHER_CLASS_ID,
          mock: {
            id: historicalMockId,
            schoolId: SCHOOL_ID,
            mockNumber: 1,
            name: 'Mock 1',
            date: null,
            isActive: true,
          },
          completion: { id: 'completion-old' },
          class: { level: 'JHS 2B' },
          requiredSubjects: fourCoreTwoEligible(),
        },
      ],
    });
    const result = await service.getStudentMockList(STUDENT_ID, SCHOOL_ID);
    expect(result.mocks).toHaveLength(1);
    expect(result.mocks[0]).toEqual(
      expect.objectContaining({
        mockId: historicalMockId,
        classId: OTHER_CLASS_ID,
        className: 'JHS 2B',
        finalized: true,
      }),
    );
  });

  it('filters out a MockClass row that matches neither the current class nor an own-result key', async () => {
    const { service } = makeService({
      ownResults: [],
      mockClasses: [
        {
          id: 'mockclass-unrelated',
          mockId: 'mock-unrelated',
          classId: 'class-unrelated',
          mock: {
            id: 'mock-unrelated',
            schoolId: SCHOOL_ID,
            mockNumber: 9,
            name: 'Unrelated',
            date: null,
            isActive: true,
          },
          completion: null,
          class: { level: 'JHS 1A' },
          requiredSubjects: fourCoreTwoEligible(),
        },
      ],
    });
    const result = await service.getStudentMockList(STUDENT_ID, SCHOOL_ID);
    expect(result.mocks).toEqual([]);
  });

  it('keeps multiple Mocks independent (one finalized, one pending)', async () => {
    const { service } = makeService({
      ownResults: resultsFor(MOCK_ID, CLASS_ID, {
        english: 2,
        math: 3,
        science: 2,
        social: 1,
        french: 4,
        rme: 6,
      }),
      mockClasses: [
        {
          id: MOCK_CLASS_ID,
          mockId: MOCK_ID,
          classId: CLASS_ID,
          mock: {
            id: MOCK_ID,
            schoolId: SCHOOL_ID,
            mockNumber: 1,
            name: 'Mock 1',
            date: null,
            isActive: true,
          },
          completion: { id: 'completion-1' },
          class: { level: 'JHS 3A' },
          requiredSubjects: fourCoreTwoEligible(),
        },
        {
          id: 'mockclass-2',
          mockId: 'mock-2',
          classId: CLASS_ID,
          mock: {
            id: 'mock-2',
            schoolId: SCHOOL_ID,
            mockNumber: 2,
            name: 'Mock 2',
            date: null,
            isActive: true,
          },
          completion: null,
          class: { level: 'JHS 3A' },
          requiredSubjects: fourCoreTwoEligible(),
        },
      ],
    });
    const result = await service.getStudentMockList(STUDENT_ID, SCHOOL_ID);
    const byMockId = Object.fromEntries(result.mocks.map((m) => [m.mockId, m]));
    expect(byMockId[MOCK_ID]).toEqual(
      expect.objectContaining({ finalized: true, aggregate: 18 }),
    );
    expect(byMockId['mock-2']).toEqual(
      expect.objectContaining({ finalized: false, aggregate: null }),
    );
  });

  it('never exposes rawScore/maxScore/teacherId', async () => {
    const { service } = makeService({
      ownResults: resultsFor(MOCK_ID, CLASS_ID, {
        english: 2,
        math: 3,
        science: 2,
        social: 1,
        french: 4,
        rme: 6,
      }),
    });
    const result = await service.getStudentMockList(STUDENT_ID, SCHOOL_ID);
    const serialized = JSON.stringify(result);
    expect(serialized).not.toMatch(/rawScore/);
    expect(serialized).not.toMatch(/maxScore/);
    expect(serialized).not.toMatch(/teacherId/);
  });

  it('orders Mocks by mockNumber descending', async () => {
    const { service } = makeService({
      ownResults: [],
      mockClasses: [
        {
          id: 'mc-1',
          mockId: 'mock-a',
          classId: CLASS_ID,
          mock: {
            id: 'mock-a',
            schoolId: SCHOOL_ID,
            mockNumber: 1,
            name: 'Mock 1',
            date: null,
            isActive: true,
          },
          completion: null,
          class: { level: 'JHS 3A' },
          requiredSubjects: fourCoreTwoEligible(),
        },
        {
          id: 'mc-3',
          mockId: 'mock-c',
          classId: CLASS_ID,
          mock: {
            id: 'mock-c',
            schoolId: SCHOOL_ID,
            mockNumber: 3,
            name: 'Mock 3',
            date: null,
            isActive: true,
          },
          completion: null,
          class: { level: 'JHS 3A' },
          requiredSubjects: fourCoreTwoEligible(),
        },
        {
          id: 'mc-2',
          mockId: 'mock-b',
          classId: CLASS_ID,
          mock: {
            id: 'mock-b',
            schoolId: SCHOOL_ID,
            mockNumber: 2,
            name: 'Mock 2',
            date: null,
            isActive: true,
          },
          completion: null,
          class: { level: 'JHS 3A' },
          requiredSubjects: fourCoreTwoEligible(),
        },
      ],
    });
    const result = await service.getStudentMockList(STUDENT_ID, SCHOOL_ID);
    expect(result.mocks.map((m) => m.mockNumber)).toEqual([3, 2, 1]);
  });

  it('throws BadRequestException when a finalized Mock has a misconfigured CORE count', async () => {
    const { service } = makeService({
      ownResults: resultsFor(MOCK_ID, CLASS_ID, {
        english: 2,
        math: 3,
        science: 2,
        french: 4,
        rme: 6,
      }),
      mockClasses: [
        {
          id: MOCK_CLASS_ID,
          mockId: MOCK_ID,
          classId: CLASS_ID,
          mock: {
            id: MOCK_ID,
            schoolId: SCHOOL_ID,
            mockNumber: 1,
            name: 'Mock 1',
            date: null,
            isActive: true,
          },
          completion: { id: 'completion-1' },
          class: { level: 'JHS 3A' },
          requiredSubjects: [
            requiredSubject('english', 'CORE'),
            requiredSubject('math', 'CORE'),
            requiredSubject('science', 'CORE'),
            requiredSubject('french', 'ELIGIBLE'),
            requiredSubject('rme', 'ELIGIBLE'),
          ],
        },
      ],
    });
    await expect(
      service.getStudentMockList(STUDENT_ID, SCHOOL_ID),
    ).rejects.toThrow(BadRequestException);
  });

  it('fetches MockClass and MockResult exactly once regardless of how many Mocks are returned (no N+1)', async () => {
    const { service, mockClassFindMany, mockResultFindMany } = makeService({
      ownResults: resultsFor(MOCK_ID, CLASS_ID, {
        english: 2,
        math: 3,
        science: 2,
        social: 1,
        french: 4,
        rme: 6,
      }),
      mockClasses: [
        {
          id: 'mc-1',
          mockId: 'mock-1',
          classId: CLASS_ID,
          mock: {
            id: 'mock-1',
            schoolId: SCHOOL_ID,
            mockNumber: 1,
            name: 'Mock 1',
            date: null,
            isActive: true,
          },
          completion: { id: 'c1' },
          class: { level: 'JHS 3A' },
          requiredSubjects: fourCoreTwoEligible(),
        },
        {
          id: 'mc-2',
          mockId: 'mock-2',
          classId: CLASS_ID,
          mock: {
            id: 'mock-2',
            schoolId: SCHOOL_ID,
            mockNumber: 2,
            name: 'Mock 2',
            date: null,
            isActive: true,
          },
          completion: null,
          class: { level: 'JHS 3A' },
          requiredSubjects: fourCoreTwoEligible(),
        },
        {
          id: 'mc-3',
          mockId: 'mock-3',
          classId: CLASS_ID,
          mock: {
            id: 'mock-3',
            schoolId: SCHOOL_ID,
            mockNumber: 3,
            name: 'Mock 3',
            date: null,
            isActive: true,
          },
          completion: null,
          class: { level: 'JHS 3A' },
          requiredSubjects: fourCoreTwoEligible(),
        },
      ],
    });
    await service.getStudentMockList(STUDENT_ID, SCHOOL_ID);
    expect(mockClassFindMany).toHaveBeenCalledTimes(1);
    expect(mockResultFindMany).toHaveBeenCalledTimes(1);
  });
});

describe('StudentMockService.getStudentMockDetail', () => {
  it('throws NotFoundException when the student does not exist in the requesting school', async () => {
    const { service } = makeService({ student: null });
    await expect(
      service.getStudentMockDetail(STUDENT_ID, SCHOOL_ID, MOCK_ID),
    ).rejects.toThrow(NotFoundException);
  });

  it('throws NotFoundException when the Mock does not belong to the requesting school', async () => {
    const { service } = makeService({ mockInSchool: null });
    await expect(
      service.getStudentMockDetail(STUDENT_ID, SCHOOL_ID, MOCK_ID),
    ).rejects.toThrow(NotFoundException);
  });

  it('scopes the own-results lookup to this Mock and this student only', async () => {
    const { service, mockResultFindMany } = makeService();
    await service.getStudentMockDetail(STUDENT_ID, SCHOOL_ID, MOCK_ID);
    expect(mockResultFindMany).toHaveBeenCalledWith({
      where: { mockId: MOCK_ID, studentId: STUDENT_ID },
    });
  });

  it('throws NotFoundException with no MockClass query when there is no current class and no own results', async () => {
    const { service, mockClassFindUnique } = makeService({
      student: { classId: null },
      ownResults: [],
    });
    await expect(
      service.getStudentMockDetail(STUDENT_ID, SCHOOL_ID, MOCK_ID),
    ).rejects.toThrow(NotFoundException);
    expect(mockClassFindUnique).not.toHaveBeenCalled();
  });

  it('throws NotFoundException when the resolved class has no MockClass participation', async () => {
    const { service } = makeService({ ownResults: [], mockClass: null });
    await expect(
      service.getStudentMockDetail(STUDENT_ID, SCHOOL_ID, MOCK_ID),
    ).rejects.toThrow(NotFoundException);
  });

  it('throws ConflictException (pending) when MockClassCompletion does not exist', async () => {
    const { service } = makeService({
      ownResults: [],
      mockClass: {
        id: MOCK_CLASS_ID,
        mockId: MOCK_ID,
        classId: CLASS_ID,
        completion: null,
        class: { level: 'JHS 3A' },
        requiredSubjects: fourCoreTwoEligible(),
      },
    });
    await expect(
      service.getStudentMockDetail(STUDENT_ID, SCHOOL_ID, MOCK_ID),
    ).rejects.toThrow(ConflictException);
  });

  it('does not leak partial data in the pending response (no subject/aggregate fields thrown alongside)', async () => {
    const { service } = makeService({
      ownResults: [],
      mockClass: {
        id: MOCK_CLASS_ID,
        mockId: MOCK_ID,
        classId: CLASS_ID,
        completion: null,
        class: { level: 'JHS 3A' },
        requiredSubjects: fourCoreTwoEligible(),
      },
    });
    try {
      await service.getStudentMockDetail(STUDENT_ID, SCHOOL_ID, MOCK_ID);
      fail('expected ConflictException');
    } catch (err: any) {
      expect(err).toBeInstanceOf(ConflictException);
      const body = err.getResponse();
      expect(JSON.stringify(body)).not.toMatch(/aggregate|core|eligible/i);
    }
  });

  it('resolves the historical class from own results, not the student current class', async () => {
    const { service, mockClassFindUnique } = makeService({
      student: { classId: CLASS_ID },
      ownResults: resultsFor(MOCK_ID, OTHER_CLASS_ID, {
        english: 2,
        math: 2,
        science: 2,
        social: 2,
        french: 3,
        rme: 5,
      }),
      mockClass: {
        id: 'mockclass-old',
        mockId: MOCK_ID,
        classId: OTHER_CLASS_ID,
        completion: { id: 'completion-old' },
        class: { level: 'JHS 2B' },
        requiredSubjects: fourCoreTwoEligible(),
      },
    });
    const result = await service.getStudentMockDetail(
      STUDENT_ID,
      SCHOOL_ID,
      MOCK_ID,
    );
    expect(mockClassFindUnique).toHaveBeenCalledWith({
      where: { mockId_classId: { mockId: MOCK_ID, classId: OTHER_CLASS_ID } },
      include: expect.any(Object),
    });
    expect(result.classId).toBe(OTHER_CLASS_ID);
    expect(result.className).toBe('JHS 2B');
  });

  it('throws InternalServerErrorException when own results span more than one class for the same Mock', async () => {
    const { service } = makeService({
      ownResults: [
        ...resultsFor(MOCK_ID, CLASS_ID, { english: 2 }),
        ...resultsFor(MOCK_ID, OTHER_CLASS_ID, { math: 3 }),
      ],
    });
    await expect(
      service.getStudentMockDetail(STUDENT_ID, SCHOOL_ID, MOCK_ID),
    ).rejects.toThrow(InternalServerErrorException);
  });

  it('returns the full completed result with correct aggregate, core grades, and eligible selection', async () => {
    const { service } = makeService({
      ownResults: resultsFor(MOCK_ID, CLASS_ID, {
        english: 2,
        math: 3,
        science: 2,
        social: 1,
        french: 4,
        rme: 6,
      }),
    });
    const result = await service.getStudentMockDetail(
      STUDENT_ID,
      SCHOOL_ID,
      MOCK_ID,
    );
    expect(result.finalized).toBe(true);
    expect(result.aggregate).toBe(18);
    expect(result.core).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ subjectId: 'english', grade: 2 }),
        expect.objectContaining({ subjectId: 'math', grade: 3 }),
        expect.objectContaining({ subjectId: 'science', grade: 2 }),
        expect.objectContaining({ subjectId: 'social', grade: 1 }),
      ]),
    );
    const french = result.eligible.find((e) => e.subjectId === 'french');
    const rme = result.eligible.find((e) => e.subjectId === 'rme');
    expect(french?.selected).toBe(true);
    expect(rme?.selected).toBe(true);
  });

  it('selects the best two of more than two eligible subjects', async () => {
    const { service } = makeService({
      ownResults: resultsFor(MOCK_ID, CLASS_ID, {
        english: 2,
        math: 2,
        science: 2,
        social: 2,
        french: 5,
        rme: 2,
        ict: 8,
      }),
      mockClass: {
        id: MOCK_CLASS_ID,
        mockId: MOCK_ID,
        classId: CLASS_ID,
        completion: { id: 'completion-1' },
        class: { level: 'JHS 3A' },
        requiredSubjects: [
          requiredSubject('english', 'CORE'),
          requiredSubject('math', 'CORE'),
          requiredSubject('science', 'CORE'),
          requiredSubject('social', 'CORE'),
          requiredSubject('french', 'ELIGIBLE'),
          requiredSubject('rme', 'ELIGIBLE'),
          requiredSubject('ict', 'ELIGIBLE'),
        ],
      },
    });
    const result = await service.getStudentMockDetail(
      STUDENT_ID,
      SCHOOL_ID,
      MOCK_ID,
    );
    const selected = result.eligible
      .filter((e) => e.selected)
      .map((e) => e.subjectId)
      .sort();
    expect(selected).toEqual(['french', 'rme']);
    expect(result.eligible.find((e) => e.subjectId === 'ict')?.selected).toBe(
      false,
    );
  });

  it('never exposes rawScore/maxScore/teacherId', async () => {
    const { service } = makeService({
      ownResults: resultsFor(MOCK_ID, CLASS_ID, {
        english: 2,
        math: 3,
        science: 2,
        social: 1,
        french: 4,
        rme: 6,
      }),
    });
    const result = await service.getStudentMockDetail(
      STUDENT_ID,
      SCHOOL_ID,
      MOCK_ID,
    );
    const serialized = JSON.stringify(result);
    expect(serialized).not.toMatch(/rawScore/);
    expect(serialized).not.toMatch(/maxScore/);
    expect(serialized).not.toMatch(/teacherId/);
  });

  it('returns exactly the documented top-level response shape', async () => {
    const { service } = makeService({
      ownResults: resultsFor(MOCK_ID, CLASS_ID, {
        english: 2,
        math: 3,
        science: 2,
        social: 1,
        french: 4,
        rme: 6,
      }),
    });
    const result = await service.getStudentMockDetail(
      STUDENT_ID,
      SCHOOL_ID,
      MOCK_ID,
    );
    expect(Object.keys(result).sort()).toEqual(
      [
        'aggregate',
        'classId',
        'className',
        'core',
        'eligible',
        'finalized',
        'isActive',
        'mockDate',
        'mockId',
        'mockName',
        'mockNumber',
      ].sort(),
    );
  });

  it('throws InternalServerErrorException when a required subject has no matching result despite finalization', async () => {
    const { service } = makeService({
      ownResults: resultsFor(MOCK_ID, CLASS_ID, {
        english: 2,
        math: 3,
        science: 2,
        social: 1,
        french: 4,
      }),
    });
    await expect(
      service.getStudentMockDetail(STUDENT_ID, SCHOOL_ID, MOCK_ID),
    ).rejects.toThrow(InternalServerErrorException);
  });
});
