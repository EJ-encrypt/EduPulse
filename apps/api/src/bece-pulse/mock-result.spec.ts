import { Reflector } from '@nestjs/core';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';

import { Role } from '@prisma/client';

import { MockResultService } from './mock-result.service';
import { MockResultController } from './mock-result.controller';
import { RolesGuard } from '../auth/guards/roles.guard';

const MOCK_ID = 'mock-1';
const CLASS_ID = 'class-1';
const SUBJECT_ID = 'subject-math';
const TEACHER_ID = 'teacher-1';
const MOCK_CLASS_ID = 'mockclass-1';
const SCHOOL_ID = 'school-1';

function makeService(
  overrides: {
    mock?: unknown;
    schoolClass?: unknown;
    subject?: unknown;
    teachingAssignment?: unknown;
    mockClass?: unknown;
    requiredSubject?: unknown;
    completion?: unknown;
    requiredSubjects?: unknown[];
    studentCount?: number;
    resultCount?: number;
    roster?: {
      id: string;
      studentId: string;
      firstName: string;
      lastName: string;
    }[];
    studentLookup?: Record<string, unknown>;
    existingResultsByStudent?: Record<string, { teacherId: string }>;
    correctResultTarget?: unknown;
  } = {},
) {
  const txUpsert = jest.fn().mockResolvedValue(undefined);
  const completionCreate = jest
    .fn()
    .mockResolvedValue({ id: 'completion-1', mockClassId: MOCK_CLASS_ID });
  const resultUpdate = jest
    .fn()
    .mockImplementation(({ data }: any) => ({ id: 'result-1', ...data }));

  const defaultRoster = overrides.roster ?? [
    {
      id: 'student-1',
      studentId: 'STU-001',
      firstName: 'Ama',
      lastName: 'Mensah',
    },
  ];

  const prisma = {
    mock: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          overrides.mock !== undefined
            ? overrides.mock
            : { id: MOCK_ID, schoolId: SCHOOL_ID, isActive: true },
        ),
    },

    class: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          overrides.schoolClass !== undefined
            ? overrides.schoolClass
            : { id: CLASS_ID, schoolId: SCHOOL_ID },
        ),
    },

    subject: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          overrides.subject !== undefined
            ? overrides.subject
            : { id: SUBJECT_ID, schoolId: SCHOOL_ID },
        ),
    },

    teachingAssignment: {
      findFirst: jest.fn().mockResolvedValue(
        overrides.teachingAssignment !== undefined
          ? overrides.teachingAssignment
          : {
              teacherId: TEACHER_ID,
              classId: CLASS_ID,
              subjectId: SUBJECT_ID,
            },
      ),
    },

    mockClass: {
      findUnique: jest
        .fn()
        .mockResolvedValue(
          overrides.mockClass !== undefined
            ? overrides.mockClass
            : { id: MOCK_CLASS_ID, mockId: MOCK_ID, classId: CLASS_ID },
        ),
    },

    mockClassRequiredSubject: {
      findUnique: jest.fn().mockResolvedValue(
        overrides.requiredSubject !== undefined
          ? overrides.requiredSubject
          : {
              mockClassId: MOCK_CLASS_ID,
              subjectId: SUBJECT_ID,
              category: 'CORE',
            },
      ),
      findMany: jest.fn().mockResolvedValue(
        overrides.requiredSubjects ?? [
          {
            mockClassId: MOCK_CLASS_ID,
            subjectId: SUBJECT_ID,
            category: 'CORE',
          },
        ],
      ),
    },

    mockClassCompletion: {
      findUnique: jest
        .fn()
        .mockResolvedValue(
          overrides.completion !== undefined ? overrides.completion : null,
        ),
      create: completionCreate,
    },

    user: {
      findFirst: jest.fn().mockImplementation(({ where }: any) => {
        if (overrides.studentLookup && where.id in overrides.studentLookup) {
          return overrides.studentLookup[where.id];
        }
        return {
          id: where.id,
          schoolId: SCHOOL_ID,
          classId: CLASS_ID,
          role: 'STUDENT',
        };
      }),
      findMany: jest.fn().mockResolvedValue(defaultRoster),
      count: jest
        .fn()
        .mockResolvedValue(overrides.studentCount ?? defaultRoster.length),
    },

    mockResult: {
      findMany: jest.fn().mockImplementation(({ where }: any) => {
        if (!overrides.existingResultsByStudent) return [];
        if (where.studentId?.in) {
          return where.studentId.in
            .filter((id: string) => overrides.existingResultsByStudent![id])
            .map((id: string) => ({
              studentId: id,
              ...overrides.existingResultsByStudent![id],
            }));
        }
        return Object.entries(overrides.existingResultsByStudent).map(
          ([studentId, v]) => ({
            studentId,
            ...v,
          }),
        );
      }),
      count: jest.fn().mockResolvedValue(overrides.resultCount ?? 0),
      findFirst: jest
        .fn()
        .mockResolvedValue(overrides.correctResultTarget ?? null),
    },

    $transaction: jest
      .fn()
      .mockImplementation((callback: any) =>
        callback({ mockResult: { upsert: txUpsert } }),
      ),
  };

  // correctResult uses mockResult.findFirst / mockResult.update, not findMany.
  (prisma.mockResult as any).update = resultUpdate;

  const service = new MockResultService(prisma as any);

  return { service, prisma, txUpsert, completionCreate, resultUpdate };
}

describe('MockResultService.submitResults', () => {
  it('Test: valid teacher submission succeeds, storing the class snapshot, teacher attribution, and the server-computed EduPulse Mock grade', async () => {
    const { service, txUpsert } = makeService();

    await service.submitResults(
      TEACHER_ID,
      SCHOOL_ID,
      MOCK_ID,
      CLASS_ID,
      SUBJECT_ID,
      {
        results: [{ studentId: 'student-1', rawScore: 72, maxScore: 100 }],
      },
    );

    expect(txUpsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({
          classId: CLASS_ID,
          teacherId: TEACHER_ID,
          rawScore: 72,
          maxScore: 100,
          grade: 2, // 72% -> Grade 2 under the approved EduPulse Mock grading scale
        }),
      }),
    );
  });

  it('Test: the client cannot supply its own grade — the server always recomputes it from rawScore/maxScore', async () => {
    const { service, txUpsert } = makeService();

    await service.submitResults(
      TEACHER_ID,
      SCHOOL_ID,
      MOCK_ID,
      CLASS_ID,
      SUBJECT_ID,
      {
        // A well-formed MockResultEntryDto has no `grade` field at all; this
        // simulates a client that tries to smuggle one in anyway.
        results: [
          {
            studentId: 'student-1',
            rawScore: 72,
            maxScore: 100,
            grade: 9,
          } as any,
        ],
      },
    );

    expect(txUpsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({ grade: 2 }), // computed from 72%, not the injected 9
      }),
    );
  });

  it('Test: teacher assignment is required', async () => {
    const { service, prisma } = makeService({ teachingAssignment: null });

    await expect(
      service.submitResults(
        TEACHER_ID,
        SCHOOL_ID,
        MOCK_ID,
        CLASS_ID,
        SUBJECT_ID,
        {
          results: [{ studentId: 'student-1', rawScore: 72, maxScore: 100 }],
        },
      ),
    ).rejects.toThrow(ForbiddenException);

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('Test: the class must be participating in the Mock (MockClass relationship validated)', async () => {
    const { service } = makeService({ mockClass: null });

    await expect(
      service.submitResults(
        TEACHER_ID,
        SCHOOL_ID,
        MOCK_ID,
        CLASS_ID,
        SUBJECT_ID,
        {
          results: [{ studentId: 'student-1', rawScore: 72, maxScore: 100 }],
        },
      ),
    ).rejects.toThrow(NotFoundException);
  });

  it('Test: a student must belong to the target class', async () => {
    const { service } = makeService({ studentLookup: { 'student-1': null } });

    await expect(
      service.submitResults(
        TEACHER_ID,
        SCHOOL_ID,
        MOCK_ID,
        CLASS_ID,
        SUBJECT_ID,
        {
          results: [{ studentId: 'student-1', rawScore: 72, maxScore: 100 }],
        },
      ),
    ).rejects.toThrow(NotFoundException);
  });

  it('Test: the subject must be part of the frozen MockClassRequiredSubject set', async () => {
    const { service } = makeService({ requiredSubject: null });

    await expect(
      service.submitResults(
        TEACHER_ID,
        SCHOOL_ID,
        MOCK_ID,
        CLASS_ID,
        SUBJECT_ID,
        {
          results: [{ studentId: 'student-1', rawScore: 72, maxScore: 100 }],
        },
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('Test: rawScore exceeding maxScore is rejected', async () => {
    const { service, prisma } = makeService();

    await expect(
      service.submitResults(
        TEACHER_ID,
        SCHOOL_ID,
        MOCK_ID,
        CLASS_ID,
        SUBJECT_ID,
        {
          results: [{ studentId: 'student-1', rawScore: 120, maxScore: 100 }],
        },
      ),
    ).rejects.toThrow(BadRequestException);

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('Test: a non-positive maxScore is rejected', async () => {
    const { service } = makeService();

    await expect(
      service.submitResults(
        TEACHER_ID,
        SCHOOL_ID,
        MOCK_ID,
        CLASS_ID,
        SUBJECT_ID,
        {
          results: [{ studentId: 'student-1', rawScore: 0, maxScore: 0 }],
        },
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('Test: a negative rawScore is rejected', async () => {
    const { service } = makeService();

    await expect(
      service.submitResults(
        TEACHER_ID,
        SCHOOL_ID,
        MOCK_ID,
        CLASS_ID,
        SUBJECT_ID,
        {
          results: [{ studentId: 'student-1', rawScore: -5, maxScore: 100 }],
        },
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('Test: a duplicate student within one payload is rejected', async () => {
    const { service, prisma } = makeService();

    await expect(
      service.submitResults(
        TEACHER_ID,
        SCHOOL_ID,
        MOCK_ID,
        CLASS_ID,
        SUBJECT_ID,
        {
          results: [
            { studentId: 'student-1', rawScore: 50, maxScore: 100 },
            { studentId: 'student-1', rawScore: 60, maxScore: 100 },
          ],
        },
      ),
    ).rejects.toThrow(BadRequestException);

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});

describe('Teacher reassignment rules', () => {
  it('a newly assigned teacher can enter a still-missing result', async () => {
    const { service, txUpsert } = makeService({
      existingResultsByStudent: {},
    });

    await service.submitResults(
      'teacher-B',
      SCHOOL_ID,
      MOCK_ID,
      CLASS_ID,
      SUBJECT_ID,
      {
        results: [{ studentId: 'student-1', rawScore: 60, maxScore: 100 }],
      },
    );

    expect(txUpsert).toHaveBeenCalled();
  });

  it("a newly assigned teacher cannot overwrite a predecessor's already-submitted result", async () => {
    const { service, prisma } = makeService({
      existingResultsByStudent: { 'student-1': { teacherId: 'teacher-A' } },
    });

    await expect(
      service.submitResults(
        'teacher-B',
        SCHOOL_ID,
        MOCK_ID,
        CLASS_ID,
        SUBJECT_ID,
        {
          results: [{ studentId: 'student-1', rawScore: 60, maxScore: 100 }],
        },
      ),
    ).rejects.toThrow(ForbiddenException);

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('the original teacher may still edit their own previously submitted result', async () => {
    const { service, txUpsert } = makeService({
      existingResultsByStudent: { 'student-1': { teacherId: TEACHER_ID } },
    });

    await service.submitResults(
      TEACHER_ID,
      SCHOOL_ID,
      MOCK_ID,
      CLASS_ID,
      SUBJECT_ID,
      {
        results: [{ studentId: 'student-1', rawScore: 65, maxScore: 100 }],
      },
    );

    expect(txUpsert).toHaveBeenCalledWith(
      expect.objectContaining({
        update: expect.objectContaining({ rawScore: 65 }),
      }),
    );
  });

  it('no teacher may submit/edit once the class is finalized', async () => {
    const { service, prisma } = makeService({
      completion: { id: 'completion-1' },
    });

    await expect(
      service.submitResults(
        TEACHER_ID,
        SCHOOL_ID,
        MOCK_ID,
        CLASS_ID,
        SUBJECT_ID,
        {
          results: [{ studentId: 'student-1', rawScore: 60, maxScore: 100 }],
        },
      ),
    ).rejects.toThrow(ForbiddenException);

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('Admin can still correct a result after finalization', async () => {
    const { service, resultUpdate } = makeService({
      correctResultTarget: {
        id: 'result-1',
        rawScore: 60,
        maxScore: 100,
        teacherId: 'teacher-A',
        studentId: 'student-1',
        subjectId: SUBJECT_ID,
        classId: CLASS_ID,
        mockId: MOCK_ID,
      },
    });

    await service.correctResult(SCHOOL_ID, 'result-1', { rawScore: 82 });

    expect(resultUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { rawScore: 82, maxScore: 100, grade: 1 }, // 82% -> Grade 1, recomputed server-side
      }),
    );

    // Preserves attribution/identity — not part of the update payload.
    const updateCall = resultUpdate.mock.calls[0][0];
    expect(updateCall.data.teacherId).toBeUndefined();
    expect(updateCall.data.studentId).toBeUndefined();
  });

  it('an Admin correction for a result outside their school is rejected', async () => {
    const { service } = makeService({ correctResultTarget: null });

    await expect(
      service.correctResult(SCHOOL_ID, 'result-from-another-school', {
        rawScore: 82,
      }),
    ).rejects.toThrow(NotFoundException);
  });
});

describe('Inactive Mocks are read-only for Teachers', () => {
  it('a Teacher cannot submit a new result to an inactive Mock', async () => {
    const { service, prisma } = makeService({
      mock: { id: MOCK_ID, schoolId: SCHOOL_ID, isActive: false },
    });

    await expect(
      service.submitResults(
        TEACHER_ID,
        SCHOOL_ID,
        MOCK_ID,
        CLASS_ID,
        SUBJECT_ID,
        {
          results: [{ studentId: 'student-1', rawScore: 60, maxScore: 100 }],
        },
      ),
    ).rejects.toThrow(ForbiddenException);

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('a Teacher cannot edit their own previously submitted result on an inactive Mock', async () => {
    const { service, prisma } = makeService({
      mock: { id: MOCK_ID, schoolId: SCHOOL_ID, isActive: false },
      existingResultsByStudent: { 'student-1': { teacherId: TEACHER_ID } },
    });

    await expect(
      service.submitResults(
        TEACHER_ID,
        SCHOOL_ID,
        MOCK_ID,
        CLASS_ID,
        SUBJECT_ID,
        {
          results: [{ studentId: 'student-1', rawScore: 65, maxScore: 100 }],
        },
      ),
    ).rejects.toThrow(ForbiddenException);

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('a Teacher can still view the roster of an inactive Mock (read-only, not hidden)', async () => {
    const { service } = makeService({
      mock: { id: MOCK_ID, schoolId: SCHOOL_ID, isActive: false },
    });

    await expect(
      service.getRoster(TEACHER_ID, SCHOOL_ID, MOCK_ID, CLASS_ID, SUBJECT_ID),
    ).resolves.toBeDefined();
  });

  it('Admin correction still succeeds on an inactive Mock', async () => {
    const { service, resultUpdate } = makeService({
      mock: { id: MOCK_ID, schoolId: SCHOOL_ID, isActive: false },
      correctResultTarget: {
        id: 'result-1',
        rawScore: 60,
        maxScore: 100,
        teacherId: 'teacher-A',
        studentId: 'student-1',
        subjectId: SUBJECT_ID,
        classId: CLASS_ID,
        mockId: MOCK_ID,
      },
    });

    await service.correctResult(SCHOOL_ID, 'result-1', { rawScore: 82 });

    expect(resultUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { rawScore: 82, maxScore: 100, grade: 1 },
      }),
    );
  });

  it('regression: reactivating the Mock (isActive: true) restores the normal valid Teacher submission path', async () => {
    const { service, txUpsert } = makeService({
      mock: { id: MOCK_ID, schoolId: SCHOOL_ID, isActive: true },
    });

    await service.submitResults(
      TEACHER_ID,
      SCHOOL_ID,
      MOCK_ID,
      CLASS_ID,
      SUBJECT_ID,
      {
        results: [{ studentId: 'student-1', rawScore: 72, maxScore: 100 }],
      },
    );

    expect(txUpsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({
          rawScore: 72,
          maxScore: 100,
          grade: 2,
        }),
      }),
    );
  });

  it('the inactive-Mock rejection does not weaken existing authorization: a non-existent Mock is still 404, not 403', async () => {
    const { service } = makeService({ mock: null });

    await expect(
      service.submitResults(
        TEACHER_ID,
        SCHOOL_ID,
        'mock-from-another-school',
        CLASS_ID,
        SUBJECT_ID,
        {
          results: [{ studentId: 'student-1', rawScore: 60, maxScore: 100 }],
        },
      ),
    ).rejects.toThrow(NotFoundException);
  });

  it('the inactive-Mock rejection does not bypass the TeachingAssignment requirement', async () => {
    const { service } = makeService({
      mock: { id: MOCK_ID, schoolId: SCHOOL_ID, isActive: true },
      teachingAssignment: null,
    });

    await expect(
      service.submitResults(
        TEACHER_ID,
        SCHOOL_ID,
        MOCK_ID,
        CLASS_ID,
        SUBJECT_ID,
        {
          results: [{ studentId: 'student-1', rawScore: 60, maxScore: 100 }],
        },
      ),
    ).rejects.toThrow(ForbiddenException);
  });
});

describe('Whole-class completion', () => {
  it('missing one required subject blocks completion', async () => {
    const { service, completionCreate } = makeService({
      requiredSubjects: [
        {
          mockClassId: MOCK_CLASS_ID,
          subjectId: 'subject-math',
          category: 'CORE',
        },
        {
          mockClassId: MOCK_CLASS_ID,
          subjectId: 'subject-english',
          category: 'CORE',
        },
      ],
      studentCount: 1,
      resultCount: 1, // only 1 of the 2 required (subject × student) pairs exists
    });

    await service.submitResults(
      TEACHER_ID,
      SCHOOL_ID,
      MOCK_ID,
      CLASS_ID,
      SUBJECT_ID,
      {
        results: [{ studentId: 'student-1', rawScore: 60, maxScore: 100 }],
      },
    );

    expect(completionCreate).not.toHaveBeenCalled();
  });

  it('missing one student blocks completion', async () => {
    const { service, completionCreate } = makeService({
      studentCount: 2,
      resultCount: 1, // only 1 of the 2 required pairs exists
    });

    await service.submitResults(
      TEACHER_ID,
      SCHOOL_ID,
      MOCK_ID,
      CLASS_ID,
      SUBJECT_ID,
      {
        results: [{ studentId: 'student-1', rawScore: 60, maxScore: 100 }],
      },
    );

    expect(completionCreate).not.toHaveBeenCalled();
  });

  it('a fully covered class finalizes', async () => {
    const { service, completionCreate } = makeService({
      studentCount: 1,
      resultCount: 1, // exactly matches requiredSubjects.length (1) × studentCount (1)
    });

    await service.submitResults(
      TEACHER_ID,
      SCHOOL_ID,
      MOCK_ID,
      CLASS_ID,
      SUBJECT_ID,
      {
        results: [{ studentId: 'student-1', rawScore: 60, maxScore: 100 }],
      },
    );

    expect(completionCreate).toHaveBeenCalledWith({
      data: { mockClassId: MOCK_CLASS_ID },
    });
  });

  it('finalization is created at most once — an already-finalized class is not re-finalized', async () => {
    const { service, completionCreate } = makeService({
      completion: { id: 'already-finalized' },
    });

    await expect(
      service.submitResults(
        TEACHER_ID,
        SCHOOL_ID,
        MOCK_ID,
        CLASS_ID,
        SUBJECT_ID,
        {
          results: [{ studentId: 'student-1', rawScore: 60, maxScore: 100 }],
        },
      ),
    ).rejects.toThrow(ForbiddenException); // already finalized -> submission itself is blocked

    expect(completionCreate).not.toHaveBeenCalled();
  });

  it('the completion query is scoped to this Mock/Class only, never leaking into another class', async () => {
    const { service, prisma } = makeService({
      studentCount: 1,
      resultCount: 1,
    });

    await service.submitResults(
      TEACHER_ID,
      SCHOOL_ID,
      MOCK_ID,
      CLASS_ID,
      SUBJECT_ID,
      {
        results: [{ studentId: 'student-1', rawScore: 60, maxScore: 100 }],
      },
    );

    const countCall = prisma.mockResult.count.mock.calls.find(
      ([args]: any) => args.where?.classId,
    );

    expect(countCall[0].where).toEqual(
      expect.objectContaining({ mockId: MOCK_ID, classId: CLASS_ID }),
    );
  });
});

describe('Role authorization on MockResult endpoints', () => {
  function canActivateAs(
    role: Role,
    handlerName: 'getRoster' | 'submitResults' | 'correctResult',
  ) {
    const guard = new RolesGuard(new Reflector());

    const controllerPrototype =
      MockResultController.prototype as unknown as Record<string, () => void>;

    const handler = controllerPrototype[handlerName];

    const context: any = {
      getHandler: () => handler,
      getClass: () => MockResultController,
      switchToHttp: () => ({ getRequest: () => ({ user: { role } }) }),
    };

    return guard.canActivate(context);
  }

  it('a STUDENT cannot access the teacher roster/submission routes', () => {
    expect(canActivateAs(Role.STUDENT, 'getRoster')).toBe(false);
    expect(canActivateAs(Role.STUDENT, 'submitResults')).toBe(false);
  });

  it('a TEACHER cannot correct results directly (Admin-only route)', () => {
    expect(canActivateAs(Role.TEACHER, 'correctResult')).toBe(false);
  });

  it('a TEACHER is allowed on the roster/submission routes, and SCHOOL_ADMIN on correction', () => {
    expect(canActivateAs(Role.TEACHER, 'getRoster')).toBe(true);
    expect(canActivateAs(Role.TEACHER, 'submitResults')).toBe(true);
    expect(canActivateAs(Role.SCHOOL_ADMIN, 'correctResult')).toBe(true);
  });
});
