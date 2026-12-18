import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';

import { TeacherMockResultsService } from './teacher-mock-results.service';

const TEACHER_ID = 'teacher-1';
const SCHOOL_ID = 'school-1';
const CLASS_ID = 'class-1';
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

function studentRow(
  id: string,
  firstName: string,
  lastName: string,
  studentCode: string | null = null,
) {
  return { id, studentId: studentCode, firstName, lastName };
}

function resultRow(
  studentId: string,
  subjectId: string,
  grade: number | null,
  overrides: Record<string, unknown> = {},
) {
  return {
    mockId: MOCK_ID,
    studentId,
    subjectId,
    classId: CLASS_ID,
    teacherId: 'teacher-x',
    rawScore: 0,
    maxScore: 100,
    grade,
    ...overrides,
  };
}

function resultsFor(
  studentId: string,
  gradeBySubjectId: Record<string, number>,
) {
  return Object.entries(gradeBySubjectId).map(([subjectId, grade]) =>
    resultRow(studentId, subjectId, grade),
  );
}

function makeService(
  overrides: {
    schoolClass?: unknown;
    mockInSchool?: unknown;
    mockClass?: unknown;
    teachingAssignment?: unknown;
    completion?: unknown;
    requiredSubjects?: unknown[];
    students?: unknown[];
    results?: unknown[];
  } = {},
) {
  const classFindFirst = jest
    .fn()
    .mockResolvedValue(
      overrides.schoolClass !== undefined
        ? overrides.schoolClass
        : { id: CLASS_ID, schoolId: SCHOOL_ID, level: 'JHS 3A' },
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

  const mockClassFindUnique = jest
    .fn()
    .mockResolvedValue(
      overrides.mockClass !== undefined
        ? overrides.mockClass
        : { id: MOCK_CLASS_ID, mockId: MOCK_ID, classId: CLASS_ID },
    );

  const teachingAssignmentFindFirst = jest
    .fn()
    .mockResolvedValue(
      overrides.teachingAssignment !== undefined
        ? overrides.teachingAssignment
        : { id: 'ta-1' },
    );

  const completionFindUnique = jest
    .fn()
    .mockResolvedValue(
      overrides.completion !== undefined
        ? overrides.completion
        : { id: 'completion-1' },
    );

  const requiredSubjectFindMany = jest
    .fn()
    .mockResolvedValue(overrides.requiredSubjects ?? fourCoreTwoEligible());

  const userFindMany = jest
    .fn()
    .mockResolvedValue(
      overrides.students ?? [
        studentRow('student-1', 'Ama', 'Mensah', 'STU-001'),
      ],
    );

  const defaultResults = [
    ...resultsFor('student-1', {
      english: 2,
      math: 3,
      science: 2,
      social: 1,
      french: 4,
      rme: 6,
    }),
  ];

  const mockResultFindMany = jest
    .fn()
    .mockResolvedValue(overrides.results ?? defaultResults);

  const prisma = {
    class: { findFirst: classFindFirst },
    mock: { findFirst: mockFindFirst },
    mockClass: { findUnique: mockClassFindUnique },
    teachingAssignment: { findFirst: teachingAssignmentFindFirst },
    mockClassCompletion: { findUnique: completionFindUnique },
    mockClassRequiredSubject: { findMany: requiredSubjectFindMany },
    user: { findMany: userFindMany },
    mockResult: { findMany: mockResultFindMany },
  };

  const service = new TeacherMockResultsService(prisma as any);

  return {
    service,
    prisma,
    classFindFirst,
    mockFindFirst,
    mockClassFindUnique,
    teachingAssignmentFindFirst,
    completionFindUnique,
    requiredSubjectFindMany,
    userFindMany,
    mockResultFindMany,
  };
}

describe('TeacherMockResultsService.getClassResults — authorization', () => {
  it('an assigned teacher succeeds', async () => {
    const { service } = makeService();
    await expect(
      service.getClassResults(TEACHER_ID, SCHOOL_ID, CLASS_ID, MOCK_ID),
    ).resolves.toBeDefined();
  });

  it('a teacher with no TeachingAssignment for the class is rejected', async () => {
    const { service } = makeService({ teachingAssignment: null });
    await expect(
      service.getClassResults(TEACHER_ID, SCHOOL_ID, CLASS_ID, MOCK_ID),
    ).rejects.toThrow(ForbiddenException);
  });

  it('a class belonging to another school is rejected', async () => {
    const { service } = makeService({ schoolClass: null });
    await expect(
      service.getClassResults(
        TEACHER_ID,
        SCHOOL_ID,
        'class-elsewhere',
        MOCK_ID,
      ),
    ).rejects.toThrow(NotFoundException);
  });

  it('a Mock belonging to another school is rejected', async () => {
    const { service } = makeService({ mockInSchool: null });
    await expect(
      service.getClassResults(
        TEACHER_ID,
        SCHOOL_ID,
        CLASS_ID,
        'mock-elsewhere',
      ),
    ).rejects.toThrow(NotFoundException);
  });

  it('a class not participating in this Mock is rejected', async () => {
    const { service } = makeService({ mockClass: null });
    await expect(
      service.getClassResults(TEACHER_ID, SCHOOL_ID, CLASS_ID, MOCK_ID),
    ).rejects.toThrow(NotFoundException);
  });

  it('authorization is checked before the completion state is revealed (an unassigned teacher never reaches the completion check)', async () => {
    const { service, completionFindUnique } = makeService({
      teachingAssignment: null,
    });
    await expect(
      service.getClassResults(TEACHER_ID, SCHOOL_ID, CLASS_ID, MOCK_ID),
    ).rejects.toThrow(ForbiddenException);
    expect(completionFindUnique).not.toHaveBeenCalled();
  });
});

describe('TeacherMockResultsService.getClassResults — completion gate', () => {
  it('an incomplete MockClass returns a pending state (ConflictException), not partial results', async () => {
    const { service } = makeService({ completion: null });
    await expect(
      service.getClassResults(TEACHER_ID, SCHOOL_ID, CLASS_ID, MOCK_ID),
    ).rejects.toThrow(ConflictException);
  });

  it('a complete MockClass returns results', async () => {
    const { service } = makeService();
    const result = await service.getClassResults(
      TEACHER_ID,
      SCHOOL_ID,
      CLASS_ID,
      MOCK_ID,
    );
    expect(result.finalized).toBe(true);
    expect(result.students).toHaveLength(1);
  });
});

describe('TeacherMockResultsService.getClassResults — data integrity', () => {
  it('exactly 4 CORE subjects works', async () => {
    const { service } = makeService();
    await expect(
      service.getClassResults(TEACHER_ID, SCHOOL_ID, CLASS_ID, MOCK_ID),
    ).resolves.toBeDefined();
  });

  it('more than 4 CORE subjects fails', async () => {
    const requiredSubjects = [
      ...fourCoreTwoEligible(),
      requiredSubject('ict', 'CORE'),
    ];
    const { service } = makeService({
      requiredSubjects,
      results: resultsFor('student-1', {
        english: 1,
        math: 1,
        science: 1,
        social: 1,
        ict: 1,
        french: 1,
        rme: 1,
      }),
    });
    await expect(
      service.getClassResults(TEACHER_ID, SCHOOL_ID, CLASS_ID, MOCK_ID),
    ).rejects.toThrow(BadRequestException);
  });

  it('fewer than 4 CORE subjects fails', async () => {
    const requiredSubjects = [
      requiredSubject('english', 'CORE'),
      requiredSubject('math', 'CORE'),
      requiredSubject('french', 'ELIGIBLE'),
      requiredSubject('rme', 'ELIGIBLE'),
    ];
    const { service } = makeService({
      requiredSubjects,
      results: resultsFor('student-1', {
        english: 1,
        math: 1,
        french: 1,
        rme: 1,
      }),
    });
    await expect(
      service.getClassResults(TEACHER_ID, SCHOOL_ID, CLASS_ID, MOCK_ID),
    ).rejects.toThrow(BadRequestException);
  });

  it('fewer than 2 ELIGIBLE subjects fails', async () => {
    const requiredSubjects = [
      requiredSubject('english', 'CORE'),
      requiredSubject('math', 'CORE'),
      requiredSubject('science', 'CORE'),
      requiredSubject('social', 'CORE'),
      requiredSubject('french', 'ELIGIBLE'),
    ];
    const { service } = makeService({
      requiredSubjects,
      results: resultsFor('student-1', {
        english: 1,
        math: 1,
        science: 1,
        social: 1,
        french: 1,
      }),
    });
    await expect(
      service.getClassResults(TEACHER_ID, SCHOOL_ID, CLASS_ID, MOCK_ID),
    ).rejects.toThrow(BadRequestException);
  });

  it('a null grade fails as a data-integrity error', async () => {
    const results = resultsFor('student-1', {
      english: 2,
      math: 3,
      science: 2,
      social: 1,
      french: 4,
      rme: 6,
    }).map((r) => (r.subjectId === 'rme' ? { ...r, grade: null } : r));
    const { service } = makeService({ results });
    await expect(
      service.getClassResults(TEACHER_ID, SCHOOL_ID, CLASS_ID, MOCK_ID),
    ).rejects.toThrow(InternalServerErrorException);
  });

  it('an out-of-range grade fails as a data-integrity error', async () => {
    const results = resultsFor('student-1', {
      english: 2,
      math: 3,
      science: 2,
      social: 1,
      french: 4,
      rme: 6,
    }).map((r) => (r.subjectId === 'french' ? { ...r, grade: 10 } : r));
    const { service } = makeService({ results });
    await expect(
      service.getClassResults(TEACHER_ID, SCHOOL_ID, CLASS_ID, MOCK_ID),
    ).rejects.toThrow(InternalServerErrorException);
  });

  it('a missing required MockResult for a student fails as a data-integrity error', async () => {
    const results = resultsFor('student-1', {
      english: 2,
      math: 3,
      science: 2,
      social: 1,
      french: 4,
    }); // rme missing
    const { service } = makeService({ results });
    await expect(
      service.getClassResults(TEACHER_ID, SCHOOL_ID, CLASS_ID, MOCK_ID),
    ).rejects.toThrow(InternalServerErrorException);
  });

  it('a MockResult for a subject outside the frozen set fails as a data-integrity error', async () => {
    const results = [
      ...resultsFor('student-1', {
        english: 2,
        math: 3,
        science: 2,
        social: 1,
        french: 4,
        rme: 6,
      }),
      resultRow('student-1', 'computing', 3),
    ];
    const { service } = makeService({ results });
    await expect(
      service.getClassResults(TEACHER_ID, SCHOOL_ID, CLASS_ID, MOCK_ID),
    ).rejects.toThrow(InternalServerErrorException);
  });

  it('a completed class with no current students fails as a data-integrity error, not an empty-but-valid result', async () => {
    const { service } = makeService({ students: [] });
    await expect(
      service.getClassResults(TEACHER_ID, SCHOOL_ID, CLASS_ID, MOCK_ID),
    ).rejects.toThrow(InternalServerErrorException);
  });
});

describe('TeacherMockResultsService.getClassResults — calculation', () => {
  it('selects the best two of more than two ELIGIBLE subjects', async () => {
    const requiredSubjects = [
      requiredSubject('english', 'CORE'),
      requiredSubject('math', 'CORE'),
      requiredSubject('science', 'CORE'),
      requiredSubject('social', 'CORE'),
      requiredSubject('french', 'ELIGIBLE'),
      requiredSubject('rme', 'ELIGIBLE'),
      requiredSubject('computing', 'ELIGIBLE'),
    ];

    const results = resultsFor('student-1', {
      english: 1,
      math: 1,
      science: 1,
      social: 1,
      french: 4,
      rme: 6,
      computing: 3,
    });

    const { service } = makeService({ requiredSubjects, results });

    const result = await service.getClassResults(
      TEACHER_ID,
      SCHOOL_ID,
      CLASS_ID,
      MOCK_ID,
    );
    const student = result.students[0];

    expect(
      student.eligible.find((e) => e.subjectId === 'computing')?.selected,
    ).toBe(true);
    expect(
      student.eligible.find((e) => e.subjectId === 'french')?.selected,
    ).toBe(true);
    expect(student.eligible.find((e) => e.subjectId === 'rme')?.selected).toBe(
      false,
    );
    expect(student.aggregate).toBe(1 + 1 + 1 + 1 + 3 + 4); // core 4 + best2 eligible (3+4)
  });

  it('computes the correct aggregate for a student', async () => {
    const { service } = makeService();
    const result = await service.getClassResults(
      TEACHER_ID,
      SCHOOL_ID,
      CLASS_ID,
      MOCK_ID,
    );
    // core 2+3+2+1=8, both eligible used (only 2 configured) 4+6=10 -> 18
    expect(result.students[0].aggregate).toBe(18);
  });

  it('multiple students are calculated independently', async () => {
    const students = [
      studentRow('student-1', 'Ama', 'Mensah'),
      studentRow('student-2', 'Kofi', 'Owusu'),
    ];

    const results = [
      ...resultsFor('student-1', {
        english: 2,
        math: 3,
        science: 2,
        social: 1,
        french: 4,
        rme: 6,
      }),
      ...resultsFor('student-2', {
        english: 1,
        math: 1,
        science: 1,
        social: 1,
        french: 1,
        rme: 1,
      }),
    ];

    const { service } = makeService({ students, results });
    const result = await service.getClassResults(
      TEACHER_ID,
      SCHOOL_ID,
      CLASS_ID,
      MOCK_ID,
    );

    const ama = result.students.find((s) => s.studentId === 'student-1')!;
    const kofi = result.students.find((s) => s.studentId === 'student-2')!;

    expect(ama.aggregate).toBe(18);
    expect(kofi.aggregate).toBe(6);
  });

  it('scopes MockResult reads to this Mock and Class only (multiple-Mock isolation)', async () => {
    const { service, mockResultFindMany } = makeService();
    await service.getClassResults(TEACHER_ID, SCHOOL_ID, CLASS_ID, MOCK_ID);
    expect(mockResultFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { mockId: MOCK_ID, classId: CLASS_ID },
      }),
    );
  });

  it('never queries live BeceSubjectConfig — category comes only from the frozen snapshot', async () => {
    // The mocked prisma object below intentionally has no beceSubjectConfig
    // key at all; if the service ever referenced it, this would throw.
    const { service } = makeService();
    await expect(
      service.getClassResults(TEACHER_ID, SCHOOL_ID, CLASS_ID, MOCK_ID),
    ).resolves.toBeDefined();
  });
});

describe('TeacherMockResultsService.getClassResults — security', () => {
  it('never exposes rawScore, maxScore, or teacherId for any student', async () => {
    const students = [
      studentRow('student-1', 'Ama', 'Mensah'),
      studentRow('student-2', 'Kofi', 'Owusu'),
    ];

    const results = [
      ...resultsFor('student-1', {
        english: 2,
        math: 3,
        science: 2,
        social: 1,
        french: 4,
        rme: 6,
      }),
      ...resultsFor('student-2', {
        english: 1,
        math: 1,
        science: 1,
        social: 1,
        french: 1,
        rme: 1,
      }),
    ];

    const { service } = makeService({ students, results });
    const result = await service.getClassResults(
      TEACHER_ID,
      SCHOOL_ID,
      CLASS_ID,
      MOCK_ID,
    );

    const serialized = JSON.stringify(result);
    expect(serialized).not.toMatch(/rawScore/);
    expect(serialized).not.toMatch(/maxScore/);
    expect(serialized).not.toMatch(/teacherId/);
  });
});

describe('TeacherMockResultsService.getClassResults — ordering', () => {
  it('sorts students by aggregate ascending (lower is better)', async () => {
    const students = [
      studentRow('student-1', 'Ama', 'Mensah'),
      studentRow('student-2', 'Kofi', 'Owusu'),
    ];

    const results = [
      ...resultsFor('student-1', {
        english: 2,
        math: 3,
        science: 2,
        social: 1,
        french: 4,
        rme: 6,
      }), // 18
      ...resultsFor('student-2', {
        english: 1,
        math: 1,
        science: 1,
        social: 1,
        french: 1,
        rme: 1,
      }), // 6
    ];

    const { service } = makeService({ students, results });
    const result = await service.getClassResults(
      TEACHER_ID,
      SCHOOL_ID,
      CLASS_ID,
      MOCK_ID,
    );

    expect(result.students.map((s) => s.studentId)).toEqual([
      'student-2',
      'student-1',
    ]);
  });

  it('breaks a tied aggregate deterministically by student name ascending', async () => {
    const students = [
      studentRow('student-kofi', 'Kofi', 'Owusu'),
      studentRow('student-ama', 'Ama', 'Mensah'),
      studentRow('student-yaw', 'Yaw', 'Boateng'),
    ];

    const tiedGrades = {
      english: 2,
      math: 2,
      science: 2,
      social: 2,
      french: 3,
      rme: 4,
    }; // 8 + 7 = 15

    const results = [
      ...resultsFor('student-kofi', tiedGrades),
      ...resultsFor('student-ama', tiedGrades),
      ...resultsFor('student-yaw', {
        english: 1,
        math: 1,
        science: 1,
        social: 1,
        french: 1,
        rme: 1,
      }), // 6
    ];

    const { service } = makeService({ students, results });
    const result = await service.getClassResults(
      TEACHER_ID,
      SCHOOL_ID,
      CLASS_ID,
      MOCK_ID,
    );

    expect(result.students.map((s) => s.name)).toEqual([
      'Yaw Boateng', // 6, lowest
      'Ama Mensah', // tied at 15, alphabetically first
      'Kofi Owusu', // tied at 15, alphabetically second
    ]);
  });
});

describe('TeacherMockResultsService.getClassResults — response shape', () => {
  it('the top-level response contains the expected fields', async () => {
    const { service } = makeService();
    const result = await service.getClassResults(
      TEACHER_ID,
      SCHOOL_ID,
      CLASS_ID,
      MOCK_ID,
    );
    expect(Object.keys(result).sort()).toEqual(
      [
        'mockId',
        'mockNumber',
        'mockName',
        'mockDate',
        'isActive',
        'classId',
        'className',
        'finalized',
        'students',
      ].sort(),
    );
  });

  it('each student entry contains exactly the specified fields', async () => {
    const { service } = makeService();
    const result = await service.getClassResults(
      TEACHER_ID,
      SCHOOL_ID,
      CLASS_ID,
      MOCK_ID,
    );
    expect(Object.keys(result.students[0]).sort()).toEqual(
      [
        'studentId',
        'studentCode',
        'name',
        'aggregate',
        'core',
        'eligible',
      ].sort(),
    );
  });
});
