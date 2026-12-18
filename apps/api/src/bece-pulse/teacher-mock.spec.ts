import { ForbiddenException, NotFoundException } from '@nestjs/common';

import { TeacherMockService } from './teacher-mock.service';

const TEACHER_ID = 'teacher-1';
const SCHOOL_ID = 'school-1';
const CLASS_ID = 'class-1';

function requiredSubject(
  subjectId: string,
  category: 'CORE' | 'ELIGIBLE',
  name: string = subjectId,
) {
  return {
    subjectId,
    category,
    subject: { id: subjectId, name },
  };
}

function mockClass(
  overrides: {
    mockId?: string;
    mockNumber?: number;
    name?: string;
    date?: string | null;
    isActive?: boolean;
    finalized?: boolean;
    requiredSubjects?: ReturnType<typeof requiredSubject>[];
  } = {},
) {
  return {
    id: `mockclass-${overrides.mockId ?? 'mock-1'}`,
    mockId: overrides.mockId ?? 'mock-1',
    classId: CLASS_ID,
    mock: {
      id: overrides.mockId ?? 'mock-1',
      schoolId: SCHOOL_ID,
      mockNumber: overrides.mockNumber ?? 1,
      name: overrides.name ?? 'Mock 1',
      date: overrides.date !== undefined ? overrides.date : null,
      isActive: overrides.isActive ?? true,
    },
    completion: overrides.finalized ? { id: 'completion-1' } : null,
    requiredSubjects: overrides.requiredSubjects ?? [
      requiredSubject('subject-math', 'CORE', 'Mathematics'),
      requiredSubject('subject-english', 'CORE', 'English'),
    ],
  };
}

function makeService(
  overrides: {
    schoolClass?: unknown;
    assignments?: unknown[];
    mockClasses?: any[];
    studentCount?: number;
    results?: { mockId: string; subjectId: string }[];
  } = {},
) {
  const classFindFirst = jest
    .fn()
    .mockResolvedValue(
      overrides.schoolClass !== undefined
        ? overrides.schoolClass
        : { id: CLASS_ID, schoolId: SCHOOL_ID, level: 'JHS 3A' },
    );

  const teachingAssignmentFindMany = jest
    .fn()
    .mockResolvedValue(
      overrides.assignments !== undefined
        ? overrides.assignments
        : [{ subjectId: 'subject-math' }],
    );

  const mockClassFindMany = jest
    .fn()
    .mockResolvedValue(overrides.mockClasses ?? [mockClass()]);

  const userCount = jest.fn().mockResolvedValue(overrides.studentCount ?? 25);

  const mockResultFindMany = jest
    .fn()
    .mockResolvedValue(overrides.results ?? []);

  const prisma = {
    class: { findFirst: classFindFirst },
    teachingAssignment: { findMany: teachingAssignmentFindMany },
    mockClass: { findMany: mockClassFindMany },
    user: { count: userCount },
    mockResult: { findMany: mockResultFindMany },
  };

  const service = new TeacherMockService(prisma as any);

  return {
    service,
    prisma,
    classFindFirst,
    teachingAssignmentFindMany,
    mockClassFindMany,
    userCount,
    mockResultFindMany,
  };
}

describe('TeacherMockService.getTeacherClassMocks — authorization', () => {
  it('an assigned teacher succeeds', async () => {
    const { service } = makeService();

    await expect(
      service.getTeacherClassMocks(TEACHER_ID, SCHOOL_ID, CLASS_ID),
    ).resolves.toBeDefined();
  });

  it('a teacher with no TeachingAssignment for the class is rejected', async () => {
    const { service, mockClassFindMany } = makeService({ assignments: [] });

    await expect(
      service.getTeacherClassMocks(TEACHER_ID, SCHOOL_ID, CLASS_ID),
    ).rejects.toThrow(ForbiddenException);

    expect(mockClassFindMany).not.toHaveBeenCalled();
  });

  it('a class belonging to another school is rejected (404, not 403)', async () => {
    const { service, teachingAssignmentFindMany } = makeService({
      schoolClass: null,
    });

    await expect(
      service.getTeacherClassMocks(
        TEACHER_ID,
        SCHOOL_ID,
        'class-from-another-school',
      ),
    ).rejects.toThrow(NotFoundException);

    // Class existence/school-scope is checked before authorization —
    // a cross-school class ID never even reaches the assignment check.
    expect(teachingAssignmentFindMany).not.toHaveBeenCalled();
  });

  it("a valid-looking classId from another school cannot leak that school's Mocks", async () => {
    // class.findFirst is scoped by schoolId in the query itself, so a
    // classId that exists only in another school resolves to null here —
    // proving the query, not just the mock, enforces the boundary.
    const { service, prisma } = makeService({ schoolClass: null });

    await expect(
      service.getTeacherClassMocks(
        TEACHER_ID,
        SCHOOL_ID,
        'class-from-another-school',
      ),
    ).rejects.toThrow(NotFoundException);

    expect(prisma.class.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'class-from-another-school', schoolId: SCHOOL_ID },
      }),
    );
  });
});

describe('TeacherMockService.getTeacherClassMocks — Mock filtering', () => {
  it('returns every Mock the class participates in', async () => {
    const { service } = makeService({
      mockClasses: [
        mockClass({ mockId: 'mock-1', mockNumber: 1 }),
        mockClass({ mockId: 'mock-2', mockNumber: 2 }),
      ],
    });

    const result = await service.getTeacherClassMocks(
      TEACHER_ID,
      SCHOOL_ID,
      CLASS_ID,
    );

    expect(result.mocks.map((m) => m.mockId)).toEqual(['mock-1', 'mock-2']);
  });

  it('a class with no participating Mocks returns an empty list, not an error', async () => {
    const { service } = makeService({ mockClasses: [] });

    const result = await service.getTeacherClassMocks(
      TEACHER_ID,
      SCHOOL_ID,
      CLASS_ID,
    );

    expect(result.mocks).toEqual([]);
    expect(result.classId).toBe(CLASS_ID);
    expect(result.className).toBe('JHS 3A');
  });

  it('an inactive Mock remains included, not hidden', async () => {
    const { service } = makeService({
      mockClasses: [mockClass({ mockId: 'mock-1', isActive: false })],
    });

    const result = await service.getTeacherClassMocks(
      TEACHER_ID,
      SCHOOL_ID,
      CLASS_ID,
    );

    expect(result.mocks).toHaveLength(1);
    expect(result.mocks[0].isActive).toBe(false);
  });
});

describe('TeacherMockService.getTeacherClassMocks — mySubjects', () => {
  it('mySubjects is the intersection of TeachingAssignment and the frozen Mock subject set', async () => {
    const { service } = makeService({
      assignments: [
        { subjectId: 'subject-math' },
        { subjectId: 'subject-french' },
      ],
      mockClasses: [
        mockClass({
          requiredSubjects: [
            requiredSubject('subject-math', 'CORE', 'Mathematics'),
            requiredSubject('subject-english', 'CORE', 'English'),
            requiredSubject('subject-french', 'ELIGIBLE', 'French'),
          ],
        }),
      ],
    });

    const result = await service.getTeacherClassMocks(
      TEACHER_ID,
      SCHOOL_ID,
      CLASS_ID,
    );

    expect(
      result.mocks[0].mySubjects.map((s: any) => s.subjectId).sort(),
    ).toEqual(['subject-french', 'subject-math']);
  });

  it('a subject the teacher is assigned to, but that is not part of this Mock, is excluded', async () => {
    const { service } = makeService({
      assignments: [{ subjectId: 'subject-computing' }],
      mockClasses: [
        mockClass({
          requiredSubjects: [
            requiredSubject('subject-math', 'CORE', 'Mathematics'),
          ],
        }),
      ],
    });

    const result = await service.getTeacherClassMocks(
      TEACHER_ID,
      SCHOOL_ID,
      CLASS_ID,
    );

    expect(result.mocks[0].mySubjects).toEqual([]);
  });

  it("another teacher's subject is excluded from mySubjects, and other subjects' progress is not exposed", async () => {
    const { service } = makeService({
      assignments: [{ subjectId: 'subject-math' }],
      mockClasses: [
        mockClass({
          requiredSubjects: [
            requiredSubject('subject-math', 'CORE', 'Mathematics'),
            requiredSubject('subject-english', 'CORE', 'English'),
          ],
        }),
      ],
    });

    const result = await service.getTeacherClassMocks(
      TEACHER_ID,
      SCHOOL_ID,
      CLASS_ID,
    );

    expect(result.mocks[0].mySubjects.map((s: any) => s.subjectId)).toEqual([
      'subject-math',
    ]);
    expect(result.mocks[0]).not.toHaveProperty('subjectCompletion');
  });
});

describe('TeacherMockService.getTeacherClassMocks — completion counts', () => {
  it('zero submitted results in 0 / total', async () => {
    const { service } = makeService({ results: [], studentCount: 25 });

    const result = await service.getTeacherClassMocks(
      TEACHER_ID,
      SCHOOL_ID,
      CLASS_ID,
    );

    const mathCompletion = result.mocks[0].mySubjects.find(
      (s: any) => s.subjectId === 'subject-math',
    );

    expect(mathCompletion).toEqual(
      expect.objectContaining({ submittedCount: 0, totalStudents: 25 }),
    );
  });

  it('a partially submitted subject reports the correct count', async () => {
    const { service } = makeService({
      studentCount: 25,
      results: [
        { mockId: 'mock-1', subjectId: 'subject-math' },
        { mockId: 'mock-1', subjectId: 'subject-math' },
        { mockId: 'mock-1', subjectId: 'subject-math' },
      ],
    });

    const result = await service.getTeacherClassMocks(
      TEACHER_ID,
      SCHOOL_ID,
      CLASS_ID,
    );

    const mathCompletion = result.mocks[0].mySubjects.find(
      (s: any) => s.subjectId === 'subject-math',
    );

    expect(mathCompletion!.submittedCount).toBe(3);
  });

  it('a fully submitted subject reports submittedCount === totalStudents', async () => {
    const { service } = makeService({
      studentCount: 2,
      results: [
        { mockId: 'mock-1', subjectId: 'subject-math' },
        { mockId: 'mock-1', subjectId: 'subject-math' },
      ],
    });

    const result = await service.getTeacherClassMocks(
      TEACHER_ID,
      SCHOOL_ID,
      CLASS_ID,
    );

    const mathCompletion = result.mocks[0].mySubjects.find(
      (s: any) => s.subjectId === 'subject-math',
    );

    expect(mathCompletion).toEqual(
      expect.objectContaining({ submittedCount: 2, totalStudents: 2 }),
    );
  });

  it('multiple subjects have independent counts that never leak into each other', async () => {
    const { service } = makeService({
      assignments: [
        { subjectId: 'subject-math' },
        { subjectId: 'subject-english' },
      ],
      studentCount: 25,
      mockClasses: [
        mockClass({
          requiredSubjects: [
            requiredSubject('subject-math', 'CORE', 'Mathematics'),
            requiredSubject('subject-english', 'CORE', 'English'),
          ],
        }),
      ],
      results: [
        { mockId: 'mock-1', subjectId: 'subject-math' },
        { mockId: 'mock-1', subjectId: 'subject-math' },
        { mockId: 'mock-1', subjectId: 'subject-english' },
      ],
    });

    const result = await service.getTeacherClassMocks(
      TEACHER_ID,
      SCHOOL_ID,
      CLASS_ID,
    );

    const math = result.mocks[0].mySubjects.find(
      (s: any) => s.subjectId === 'subject-math',
    );
    const english = result.mocks[0].mySubjects.find(
      (s: any) => s.subjectId === 'subject-english',
    );

    expect(math!.submittedCount).toBe(2);
    expect(english!.submittedCount).toBe(1);
  });

  it("results from a different Mock never count toward this Mock's completion", async () => {
    const { service } = makeService({
      studentCount: 25,
      mockClasses: [mockClass({ mockId: 'mock-1' })],
      results: [
        { mockId: 'mock-2', subjectId: 'subject-math' },
        { mockId: 'mock-2', subjectId: 'subject-math' },
      ],
    });

    const result = await service.getTeacherClassMocks(
      TEACHER_ID,
      SCHOOL_ID,
      CLASS_ID,
    );

    const math = result.mocks[0].mySubjects.find(
      (s: any) => s.subjectId === 'subject-math',
    );

    expect(math!.submittedCount).toBe(0);
  });
});

describe('TeacherMockService.getTeacherClassMocks — security', () => {
  it('never selects or exposes raw scores, grades, or teacher attribution for other subjects', async () => {
    const { service, mockResultFindMany } = makeService({
      results: [{ mockId: 'mock-1', subjectId: 'subject-math' }],
    });

    const result = await service.getTeacherClassMocks(
      TEACHER_ID,
      SCHOOL_ID,
      CLASS_ID,
    );

    // The query itself never fetches score/grade/teacher fields.
    expect(mockResultFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        select: { mockId: true, subjectId: true },
      }),
    );

    // Nor does the response shape carry them anywhere.
    const serialized = JSON.stringify(result);
    expect(serialized).not.toMatch(/rawScore/);
    expect(serialized).not.toMatch(/"grade"/);
    expect(serialized).not.toMatch(/teacherId/);
  });
});

describe('TeacherMockService.getTeacherClassMocks — response shape', () => {
  it('each Mock entry contains exactly the specified fields', async () => {
    const { service } = makeService();

    const result = await service.getTeacherClassMocks(
      TEACHER_ID,
      SCHOOL_ID,
      CLASS_ID,
    );

    expect(Object.keys(result.mocks[0]).sort()).toEqual(
      [
        'mockId',
        'mockNumber',
        'name',
        'date',
        'isActive',
        'finalized',
        'mySubjects',
      ].sort(),
    );
  });

  it('each mySubjects entry contains exactly the specified fields', async () => {
    const { service } = makeService();

    const result = await service.getTeacherClassMocks(
      TEACHER_ID,
      SCHOOL_ID,
      CLASS_ID,
    );

    expect(Object.keys(result.mocks[0].mySubjects[0]).sort()).toEqual(
      ['subjectId', 'subjectName', 'submittedCount', 'totalStudents'].sort(),
    );
  });
});
