import { Reflector } from '@nestjs/core';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';

import { Role } from '@prisma/client';

import { MockAggregateService } from './mock-aggregate.service';
import { MockAggregateController } from './mock-aggregate.controller';
import { RolesGuard } from '../../auth/guards/roles.guard';

const MOCK_CLASS_ID = 'mockclass-1';

function requiredSubject(
  subjectId: string,
  category: 'CORE' | 'ELIGIBLE',
  name = subjectId,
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
  subjectId: string,
  grade: number | null,
  overrides: Record<string, unknown> = {},
) {
  return {
    mockId: 'mock-1',
    studentId: 'student-1',
    subjectId,
    classId: 'class-1',
    teacherId: 'teacher-1',
    rawScore: 0,
    maxScore: 100,
    grade,
    ...overrides,
  };
}

function fullResultsFor(
  requiredSubjects: ReturnType<typeof requiredSubject>[],
  gradeBySubjectId: Record<string, number>,
) {
  return requiredSubjects.map((entry) =>
    resultRow(entry.subjectId, gradeBySubjectId[entry.subjectId]),
  );
}

function makeService(
  overrides: {
    mockInSchool?: unknown;
    classInSchool?: unknown;
    mockClass?: unknown;
    teachingAssignment?: unknown;
    completion?: unknown;
    requiredSubjects?: unknown[];
    results?: unknown[];
  } = {},
) {
  const beceSubjectConfigFindMany = jest.fn().mockImplementation(() => {
    throw new Error(
      'beceSubjectConfig must never be queried by the aggregate engine',
    );
  });

  const prisma = {
    mock: {
      findFirst: jest.fn().mockImplementation(() =>
        overrides.mockInSchool !== undefined
          ? overrides.mockInSchool
          : {
              id: 'mock-1',
              schoolId: 'school-1',
              mockNumber: 1,
              name: 'Mock 1',
            },
      ),
    },

    class: {
      findFirst: jest
        .fn()
        .mockImplementation(() =>
          overrides.classInSchool !== undefined
            ? overrides.classInSchool
            : { id: 'class-1', schoolId: 'school-1', level: 'JHS 3A' },
        ),
    },

    mockClass: {
      findUnique: jest
        .fn()
        .mockImplementation(() =>
          overrides.mockClass !== undefined
            ? overrides.mockClass
            : { id: MOCK_CLASS_ID, mockId: 'mock-1', classId: 'class-1' },
        ),
    },

    teachingAssignment: {
      findFirst: jest
        .fn()
        .mockImplementation(() =>
          overrides.teachingAssignment !== undefined
            ? overrides.teachingAssignment
            : { id: 'ta-1' },
        ),
    },

    mockClassCompletion: {
      findUnique: jest
        .fn()
        .mockImplementation(() =>
          overrides.completion !== undefined
            ? overrides.completion
            : { id: 'completion-1', mockClassId: MOCK_CLASS_ID },
        ),
    },

    mockClassRequiredSubject: {
      findMany: jest
        .fn()
        .mockImplementation(() =>
          overrides.requiredSubjects !== undefined
            ? overrides.requiredSubjects
            : fourCoreTwoEligible(),
        ),
    },

    mockResult: {
      findMany: jest.fn().mockImplementation(() =>
        overrides.results !== undefined
          ? overrides.results
          : fullResultsFor(fourCoreTwoEligible(), {
              english: 2,
              math: 3,
              science: 2,
              social: 1,
              french: 4,
              rme: 6,
            }),
      ),
    },

    beceSubjectConfig: {
      findMany: beceSubjectConfigFindMany,
    },
  };

  const service = new MockAggregateService(prisma as any);

  return { service, prisma, beceSubjectConfigFindMany };
}

describe('MockAggregateService.getStudentAggregate — happy path', () => {
  it('a completed MockClass with full valid results produces the correct aggregate', async () => {
    const { service } = makeService();

    const result = await service.getStudentAggregate(
      'admin-1',
      Role.SCHOOL_ADMIN,
      'school-1',
      'mock-1',
      'class-1',
      'student-1',
    );

    // core 2+3+2+1 = 8, both eligible used since only 2 are configured (4+6=10), total 18
    expect(result.aggregate).toBe(18);
    expect(result.core).toHaveLength(4);
    expect(result.eligible).toHaveLength(2);
  });

  it('never queries live BeceSubjectConfig at any point during a successful calculation', async () => {
    const { service, beceSubjectConfigFindMany } = makeService();

    await service.getStudentAggregate(
      'admin-1',
      Role.SCHOOL_ADMIN,
      'school-1',
      'mock-1',
      'class-1',
      'student-1',
    );

    expect(beceSubjectConfigFindMany).not.toHaveBeenCalled();
  });

  it('does not query the User table for the student’s current class at all (relies only on the MockResult.classId snapshot)', async () => {
    const { service, prisma } = makeService();

    await service.getStudentAggregate(
      'admin-1',
      Role.SCHOOL_ADMIN,
      'school-1',
      'mock-1',
      'class-1',
      'student-1',
    );

    expect((prisma as any).user).toBeUndefined();
  });
});

describe('MockAggregateService.getStudentAggregate — completion gate', () => {
  it('an incomplete MockClass makes the aggregate unavailable (ConflictException), not a partial number', async () => {
    const { service } = makeService({ completion: null });

    await expect(
      service.getStudentAggregate(
        'admin-1',
        Role.SCHOOL_ADMIN,
        'school-1',
        'mock-1',
        'class-1',
        'student-1',
      ),
    ).rejects.toThrow(ConflictException);
  });
});

describe('MockAggregateService.getStudentAggregate — invalid configuration', () => {
  it('fewer than 4 CORE subjects is rejected as an invalid configuration', async () => {
    const requiredSubjects = [
      requiredSubject('english', 'CORE'),
      requiredSubject('math', 'CORE'),
      requiredSubject('french', 'ELIGIBLE'),
      requiredSubject('rme', 'ELIGIBLE'),
    ];

    const { service } = makeService({
      requiredSubjects,
      results: fullResultsFor(requiredSubjects, {
        english: 1,
        math: 1,
        french: 1,
        rme: 1,
      }),
    });

    await expect(
      service.getStudentAggregate(
        'admin-1',
        Role.SCHOOL_ADMIN,
        'school-1',
        'mock-1',
        'class-1',
        'student-1',
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('more than 4 CORE subjects is rejected as an invalid configuration', async () => {
    const requiredSubjects = [
      requiredSubject('english', 'CORE'),
      requiredSubject('math', 'CORE'),
      requiredSubject('science', 'CORE'),
      requiredSubject('social', 'CORE'),
      requiredSubject('ict', 'CORE'),
      requiredSubject('french', 'ELIGIBLE'),
      requiredSubject('rme', 'ELIGIBLE'),
    ];

    const { service } = makeService({
      requiredSubjects,
      results: fullResultsFor(requiredSubjects, {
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
      service.getStudentAggregate(
        'admin-1',
        Role.SCHOOL_ADMIN,
        'school-1',
        'mock-1',
        'class-1',
        'student-1',
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('fewer than 2 ELIGIBLE subjects is rejected as an invalid configuration', async () => {
    const requiredSubjects = [
      requiredSubject('english', 'CORE'),
      requiredSubject('math', 'CORE'),
      requiredSubject('science', 'CORE'),
      requiredSubject('social', 'CORE'),
      requiredSubject('french', 'ELIGIBLE'),
    ];

    const { service } = makeService({
      requiredSubjects,
      results: fullResultsFor(requiredSubjects, {
        english: 1,
        math: 1,
        science: 1,
        social: 1,
        french: 1,
      }),
    });

    await expect(
      service.getStudentAggregate(
        'admin-1',
        Role.SCHOOL_ADMIN,
        'school-1',
        'mock-1',
        'class-1',
        'student-1',
      ),
    ).rejects.toThrow(BadRequestException);
  });
});

describe('MockAggregateService.getStudentAggregate — student result completeness (data integrity)', () => {
  it('a missing required MockResult, despite completion, is an explicit data error', async () => {
    const requiredSubjects = fourCoreTwoEligible();

    // 'rme' has no corresponding MockResult row at all.
    const results = fullResultsFor(requiredSubjects, {
      english: 1,
      math: 1,
      science: 1,
      social: 1,
      french: 1,
    }).filter((r) => r.subjectId !== 'rme');

    const { service } = makeService({ requiredSubjects, results });

    await expect(
      service.getStudentAggregate(
        'admin-1',
        Role.SCHOOL_ADMIN,
        'school-1',
        'mock-1',
        'class-1',
        'student-1',
      ),
    ).rejects.toThrow(InternalServerErrorException);
  });

  it('a null grade on an otherwise-present result is an explicit data error, not treated as Grade 9', async () => {
    const requiredSubjects = fourCoreTwoEligible();

    const results = fullResultsFor(requiredSubjects, {
      english: 1,
      math: 1,
      science: 1,
      social: 1,
      french: 1,
      rme: 1,
    }).map((r) => (r.subjectId === 'rme' ? { ...r, grade: null } : r));

    const { service } = makeService({ requiredSubjects, results });

    await expect(
      service.getStudentAggregate(
        'admin-1',
        Role.SCHOOL_ADMIN,
        'school-1',
        'mock-1',
        'class-1',
        'student-1',
      ),
    ).rejects.toThrow(InternalServerErrorException);
  });

  it('a MockResult for a subject outside the frozen required-subject set is an explicit data error', async () => {
    const requiredSubjects = fourCoreTwoEligible();

    const results = [
      ...fullResultsFor(requiredSubjects, {
        english: 1,
        math: 1,
        science: 1,
        social: 1,
        french: 1,
        rme: 1,
      }),
      resultRow('computing', 3),
    ];

    const { service } = makeService({ requiredSubjects, results });

    await expect(
      service.getStudentAggregate(
        'admin-1',
        Role.SCHOOL_ADMIN,
        'school-1',
        'mock-1',
        'class-1',
        'student-1',
      ),
    ).rejects.toThrow(InternalServerErrorException);
  });

  it('a grade outside 1-9 on a present result is an explicit data error', async () => {
    const requiredSubjects = fourCoreTwoEligible();

    const results = fullResultsFor(requiredSubjects, {
      english: 1,
      math: 1,
      science: 1,
      social: 1,
      french: 1,
      rme: 1,
    }).map((r) => (r.subjectId === 'french' ? { ...r, grade: 10 } : r));

    const { service } = makeService({ requiredSubjects, results });

    await expect(
      service.getStudentAggregate(
        'admin-1',
        Role.SCHOOL_ADMIN,
        'school-1',
        'mock-1',
        'class-1',
        'student-1',
      ),
    ).rejects.toThrow(InternalServerErrorException);
  });

  it('no MockResult rows at all for the student in this Mock/Class is a not-found, not a data-integrity error', async () => {
    const { service } = makeService({ results: [] });

    await expect(
      service.getStudentAggregate(
        'admin-1',
        Role.SCHOOL_ADMIN,
        'school-1',
        'mock-1',
        'class-1',
        'student-1',
      ),
    ).rejects.toThrow(NotFoundException);
  });
});

describe('MockAggregateService.getStudentAggregate — historical source of truth', () => {
  it('category comes only from the frozen MockClassRequiredSubject snapshot, never live BeceSubjectConfig', async () => {
    // French is frozen as ELIGIBLE for this Mock even though a later,
    // hypothetical live BeceSubjectConfig change might mark it CORE.
    const requiredSubjects = fourCoreTwoEligible();

    const { service, beceSubjectConfigFindMany } = makeService({
      requiredSubjects,
      results: fullResultsFor(requiredSubjects, {
        english: 2,
        math: 3,
        science: 2,
        social: 1,
        french: 4,
        rme: 6,
      }),
    });

    const result = await service.getStudentAggregate(
      'admin-1',
      Role.SCHOOL_ADMIN,
      'school-1',
      'mock-1',
      'class-1',
      'student-1',
    );

    expect(result.eligible.find((e) => e.subjectId === 'french')).toBeDefined();
    expect(result.core.find((c) => c.subjectId === 'french')).toBeUndefined();
    expect(beceSubjectConfigFindMany).not.toHaveBeenCalled();
  });
});

describe('MockAggregateService.getStudentAggregate — Admin correction propagation', () => {
  it('a changed MockResult is reflected in the very next aggregate calculation, with no propagation code needed', async () => {
    const requiredSubjects = fourCoreTwoEligible();

    let currentResults = fullResultsFor(requiredSubjects, {
      english: 2,
      math: 3,
      science: 2,
      social: 1,
      french: 4,
      rme: 6,
    });

    const prisma = {
      mock: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'mock-1', schoolId: 'school-1' }),
      },
      class: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'class-1', schoolId: 'school-1' }),
      },
      mockClass: {
        findUnique: jest.fn().mockResolvedValue({
          id: MOCK_CLASS_ID,
          mockId: 'mock-1',
          classId: 'class-1',
        }),
      },
      teachingAssignment: { findFirst: jest.fn() },
      mockClassCompletion: {
        findUnique: jest.fn().mockResolvedValue({ id: 'completion-1' }),
      },
      mockClassRequiredSubject: {
        findMany: jest.fn().mockResolvedValue(requiredSubjects),
      },
      mockResult: {
        findMany: jest.fn().mockImplementation(() => currentResults),
      },
      beceSubjectConfig: { findMany: jest.fn() },
    };

    const service = new MockAggregateService(prisma as any);

    const before = await service.getStudentAggregate(
      'admin-1',
      Role.SCHOOL_ADMIN,
      'school-1',
      'mock-1',
      'class-1',
      'student-1',
    );

    // core 2+3+2+1=8, both eligible used (only 2 available) 4+6=10 -> 18
    expect(before.aggregate).toBe(18);

    // Admin corrects English from Grade 2 to Grade 1.
    currentResults = currentResults.map((r) =>
      r.subjectId === 'english' ? { ...r, grade: 1 } : r,
    );

    const after = await service.getStudentAggregate(
      'admin-1',
      Role.SCHOOL_ADMIN,
      'school-1',
      'mock-1',
      'class-1',
      'student-1',
    );

    expect(after.aggregate).toBe(before.aggregate - 1);
  });
});

describe('MockAggregateService.getStudentAggregate — authorization', () => {
  it('a Student may view their own aggregate', async () => {
    const { service } = makeService();

    await expect(
      service.getStudentAggregate(
        'student-1',
        Role.STUDENT,
        'school-1',
        'mock-1',
        'class-1',
        'student-1',
      ),
    ).resolves.toBeDefined();
  });

  it('a Student cannot view another student’s aggregate', async () => {
    const { service } = makeService();

    await expect(
      service.getStudentAggregate(
        'student-2',
        Role.STUDENT,
        'school-1',
        'mock-1',
        'class-1',
        'student-1',
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('a Teacher assigned to the class may view a student’s aggregate', async () => {
    const { service } = makeService({ teachingAssignment: { id: 'ta-1' } });

    await expect(
      service.getStudentAggregate(
        'teacher-1',
        Role.TEACHER,
        'school-1',
        'mock-1',
        'class-1',
        'student-1',
      ),
    ).resolves.toBeDefined();
  });

  it('a Teacher not assigned to the class cannot view the aggregate', async () => {
    const { service } = makeService({ teachingAssignment: null });

    await expect(
      service.getStudentAggregate(
        'teacher-1',
        Role.TEACHER,
        'school-1',
        'mock-1',
        'class-1',
        'student-1',
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('a Mock belonging to another school cannot be read (cross-school rejection)', async () => {
    const { service } = makeService({ mockInSchool: null });

    await expect(
      service.getStudentAggregate(
        'admin-1',
        Role.SCHOOL_ADMIN,
        'school-1',
        'mock-1',
        'class-1',
        'student-1',
      ),
    ).rejects.toThrow(NotFoundException);
  });

  it('a Class belonging to another school cannot be read (cross-school rejection)', async () => {
    const { service } = makeService({ classInSchool: null });

    await expect(
      service.getStudentAggregate(
        'admin-1',
        Role.SCHOOL_ADMIN,
        'school-1',
        'mock-1',
        'class-1',
        'student-1',
      ),
    ).rejects.toThrow(NotFoundException);
  });

  it('a class not participating in this Mock is not found', async () => {
    const { service } = makeService({ mockClass: null });

    await expect(
      service.getStudentAggregate(
        'admin-1',
        Role.SCHOOL_ADMIN,
        'school-1',
        'mock-1',
        'class-1',
        'student-1',
      ),
    ).rejects.toThrow(NotFoundException);
  });
});

describe('Role authorization on the Mock Aggregate endpoint', () => {
  function canActivateAs(role: Role) {
    const guard = new RolesGuard(new Reflector());

    const controllerPrototype =
      MockAggregateController.prototype as unknown as Record<
        string,
        () => void
      >;

    const handler = controllerPrototype['getStudentAggregate'];

    const context: any = {
      getHandler: () => handler,
      getClass: () => MockAggregateController,
      switchToHttp: () => ({ getRequest: () => ({ user: { role } }) }),
    };

    return guard.canActivate(context);
  }

  it('SCHOOL_ADMIN, TEACHER, and STUDENT are all allowed at the route level (fine-grained scoping happens in the service)', () => {
    expect(canActivateAs(Role.SCHOOL_ADMIN)).toBe(true);
    expect(canActivateAs(Role.TEACHER)).toBe(true);
    expect(canActivateAs(Role.STUDENT)).toBe(true);
  });

  it('PARENT is not allowed', () => {
    expect(canActivateAs(Role.PARENT)).toBe(false);
  });

  it('SUPER_ADMIN is not allowed (school-scoped resource)', () => {
    expect(canActivateAs(Role.SUPER_ADMIN)).toBe(false);
  });
});
