import { NotFoundException } from '@nestjs/common';

import { PerformanceService } from './performance.service';

const SCHOOL_A = 'school-a';
const SCHOOL_B = 'school-b';
const CLASS_A1 = 'class-a1';
const CLASS_A2 = 'class-a2';
const STUDENT_A1 = 'student-a1';

function attempt(overrides: Record<string, unknown> = {}) {
  return {
    id: 'attempt-1',
    studentId: STUDENT_A1,
    submittedAt: new Date('2026-01-01T00:00:00Z'),
    quiz: { subjectId: 'math', subject: { name: 'Mathematics' } },
    answers: [
      {
        selectedAnswer: 1,
        question: {
          marks: 2,
          correctAnswer: 1,
          topicId: 'algebra',
          topic: { id: 'algebra', name: 'Algebra' },
        },
      },
    ],
    ...overrides,
  };
}

function makeService(
  overrides: {
    school?: unknown;
    classes?: unknown[];
    roster?: unknown[];
    attempts?: unknown[];
    schoolClass?: unknown;
    classSubjects?: unknown[];
    student?: unknown;
  } = {},
) {
  const schoolFindUnique = jest
    .fn()
    .mockResolvedValue(
      overrides.school !== undefined
        ? overrides.school
        : { id: SCHOOL_A, name: 'Accra Academy' },
    );

  const classFindMany = jest.fn().mockResolvedValue(
    overrides.classes ?? [
      { id: CLASS_A1, level: 'JHS 3A' },
      { id: CLASS_A2, level: 'JHS 3B' },
    ],
  );

  const rosterDefault = [
    {
      id: STUDENT_A1,
      studentId: 'STU-001',
      firstName: 'Ama',
      lastName: 'Mensah',
      classId: CLASS_A1,
    },
  ];

  const userFindMany = jest
    .fn()
    .mockResolvedValue(overrides.roster ?? rosterDefault);

  const userFindFirst = jest.fn().mockResolvedValue(
    overrides.student !== undefined
      ? overrides.student
      : {
          id: STUDENT_A1,
          studentId: 'STU-001',
          firstName: 'Ama',
          lastName: 'Mensah',
          classId: CLASS_A1,
          class: { level: 'JHS 3A' },
        },
  );

  const quizAttemptFindMany = jest
    .fn()
    .mockResolvedValue(overrides.attempts ?? [attempt()]);

  const classFindFirst = jest
    .fn()
    .mockResolvedValue(
      overrides.schoolClass !== undefined
        ? overrides.schoolClass
        : { id: CLASS_A1, level: 'JHS 3A' },
    );

  const classSubjectFindMany = jest
    .fn()
    .mockResolvedValue(overrides.classSubjects ?? [{ subjectId: 'math' }]);

  const prisma = {
    school: { findUnique: schoolFindUnique },
    class: { findMany: classFindMany, findFirst: classFindFirst },
    user: { findMany: userFindMany, findFirst: userFindFirst },
    quizAttempt: { findMany: quizAttemptFindMany },
    classSubject: { findMany: classSubjectFindMany },
  } as any;

  const service = new PerformanceService(prisma);

  return {
    service,
    schoolFindUnique,
    classFindMany,
    userFindMany,
    userFindFirst,
    quizAttemptFindMany,
    classFindFirst,
    classSubjectFindMany,
  };
}

describe('PerformanceService.getAdminSchoolPerformanceIntelligence — authorization / school scoping', () => {
  it('throws NotFoundException when the school does not exist', async () => {
    const { service } = makeService({ school: null });
    await expect(
      service.getAdminSchoolPerformanceIntelligence(SCHOOL_A),
    ).rejects.toThrow(NotFoundException);
  });

  it('scopes the roster query to schoolId only, never a client-supplied filter', async () => {
    const { service, userFindMany } = makeService();
    await service.getAdminSchoolPerformanceIntelligence(SCHOOL_A);
    const args: any = userFindMany.mock.calls[0][0];
    expect(args.where).toEqual({ schoolId: SCHOOL_A, role: 'STUDENT' });
  });

  it('scopes the attempt query to students of this school only', async () => {
    const { service, quizAttemptFindMany } = makeService();
    await service.getAdminSchoolPerformanceIntelligence(SCHOOL_A);
    const args: any = quizAttemptFindMany.mock.calls[0][0];
    expect(args.where.student).toEqual({ schoolId: SCHOOL_A, role: 'STUDENT' });
  });

  it('scopes the class list query to schoolId', async () => {
    const { service, classFindMany } = makeService();
    await service.getAdminSchoolPerformanceIntelligence(SCHOOL_A);
    const args: any = classFindMany.mock.calls[0][0];
    expect(args.where).toEqual({ schoolId: SCHOOL_A });
  });

  it('never issues a query containing an arbitrary/different school id — SCHOOL_B never appears anywhere in the calls', async () => {
    const { service, userFindMany, quizAttemptFindMany, classFindMany } =
      makeService();
    await service.getAdminSchoolPerformanceIntelligence(SCHOOL_A);
    const allArgs = JSON.stringify([
      userFindMany.mock.calls,
      quizAttemptFindMany.mock.calls,
      classFindMany.mock.calls,
    ]);
    expect(allArgs).not.toContain(SCHOOL_B);
  });
});

describe('PerformanceService.getAdminSchoolPerformanceIntelligence — bulk queries (no N+1)', () => {
  it('fetches classes, roster, and attempts in exactly one query each regardless of school size', async () => {
    const classes = Array.from({ length: 10 }, (_, i) => ({
      id: `c${i}`,
      level: `Class ${i}`,
    }));
    const roster = Array.from({ length: 50 }, (_, i) => ({
      id: `s${i}`,
      studentId: `STU-${i}`,
      firstName: 'Student',
      lastName: `${i}`,
      classId: `c${i % 10}`,
    }));
    const attempts = roster.map((s) =>
      attempt({ id: `a-${s.id}`, studentId: s.id }),
    );
    const { service, classFindMany, userFindMany, quizAttemptFindMany } =
      makeService({ classes, roster, attempts });
    await service.getAdminSchoolPerformanceIntelligence(SCHOOL_A);
    expect(classFindMany).toHaveBeenCalledTimes(1);
    expect(userFindMany).toHaveBeenCalledTimes(1);
    expect(quizAttemptFindMany).toHaveBeenCalledTimes(1);
  });
});

describe('PerformanceService.getAdminSchoolPerformanceIntelligence — school aggregation', () => {
  it('returns a class comparison entry for every class, with correct per-class counts', async () => {
    const roster = [
      {
        id: 's1',
        studentId: 'STU-1',
        firstName: 'A',
        lastName: 'A',
        classId: CLASS_A1,
      },
      {
        id: 's2',
        studentId: 'STU-2',
        firstName: 'B',
        lastName: 'B',
        classId: CLASS_A2,
      },
    ];
    // 20 questions needed to clear evidence floor; simulate via repeated rows
    const manyAttempts = Array.from({ length: 20 }, (_, i) =>
      attempt({
        id: `a1-${i}`,
        studentId: 's1',
        answers: [
          {
            selectedAnswer: 1,
            question: {
              marks: 1,
              correctAnswer: 1,
              topicId: 'strong-topic',
              topic: { id: 'strong-topic', name: 'Strong' },
            },
          },
        ],
      }),
    );
    const { service } = makeService({ roster, attempts: manyAttempts });
    const result =
      await service.getAdminSchoolPerformanceIntelligence(SCHOOL_A);
    expect(result.classes).toHaveLength(2);
    const classA1 = result.classes.find((c: any) => c.classId === CLASS_A1);
    const classA2 = result.classes.find((c: any) => c.classId === CLASS_A2);
    expect(classA1!.totalStudents).toBe(1);
    expect(classA1!.strongCount).toBe(1);
    expect(classA2!.totalStudents).toBe(1);
    expect(classA2!.assessedTopicCount).toBe(0); // student s2 has no evidence at all
  });

  it('does not perform additional database queries when computing the per-class comparison table', async () => {
    const { service, classFindMany, userFindMany, quizAttemptFindMany } =
      makeService();
    await service.getAdminSchoolPerformanceIntelligence(SCHOOL_A);
    // still exactly 1 call each even though class comparison logic ran per-class
    expect(classFindMany).toHaveBeenCalledTimes(1);
    expect(userFindMany).toHaveBeenCalledTimes(1);
    expect(quizAttemptFindMany).toHaveBeenCalledTimes(1);
  });

  it('attaches classId/className to studentsNeedingAttention entries from the roster/class list', async () => {
    // 2 topics x 10 questions x 2 marks = 20 marks each, clearing the HIGH
    // evidence-strength double-floor, all answered wrong => 2 HIGH-evidence
    // WEAK topics => HIGH attention tier.
    const manyAttempts = Array.from({ length: 20 }, (_, i) =>
      attempt({
        id: `a-${i}`,
        answers: [
          {
            selectedAnswer: 2,
            question: {
              marks: 2,
              correctAnswer: 1,
              topicId: `t${i % 2}`,
              topic: { id: `t${i % 2}`, name: `Topic ${i % 2}` },
            },
          },
        ],
      }),
    );
    const { service } = makeService({ attempts: manyAttempts });
    const result =
      await service.getAdminSchoolPerformanceIntelligence(SCHOOL_A);
    expect(result.studentsNeedingAttention.length).toBeGreaterThan(0);
    expect(result.studentsNeedingAttention[0]).toEqual(
      expect.objectContaining({
        studentId: STUDENT_A1,
        classId: CLASS_A1,
        className: 'JHS 3A',
      }),
    );
  });

  it('returns safe empty data for a school with no evidence', async () => {
    const { service } = makeService({ roster: [], attempts: [], classes: [] });
    const result =
      await service.getAdminSchoolPerformanceIntelligence(SCHOOL_A);
    expect(result.overview).toEqual(
      expect.objectContaining({
        totalStudents: 0,
        totalClasses: 0,
        assessedTopicCount: 0,
        strongCount: 0,
        proficientCount: 0,
        developingCount: 0,
        weakCount: 0,
        insufficientDataCount: 0,
      }),
    );
    expect(result.subjects).toEqual([]);
    expect(result.classes).toEqual([]);
    expect(result.strongAreas).toEqual([]);
    expect(result.focusAreas).toEqual([]);
    expect(result.studentsNeedingAttention).toEqual([]);
  });

  it('never exposes rawScore, maxScore, or teacherId', async () => {
    const { service } = makeService();
    const result =
      await service.getAdminSchoolPerformanceIntelligence(SCHOOL_A);
    const serialized = JSON.stringify(result);
    expect(serialized).not.toMatch(/rawScore/);
    expect(serialized).not.toMatch(/maxScore/);
    expect(serialized).not.toMatch(/"teacherId"/);
  });
});

describe('PerformanceService.getAdminClassPerformanceIntelligence — school scoping', () => {
  it('throws NotFoundException when the class does not belong to this school (cross-school access blocked)', async () => {
    const { service, classFindFirst } = makeService({ schoolClass: null });
    await expect(
      service.getAdminClassPerformanceIntelligence(SCHOOL_A, CLASS_A1),
    ).rejects.toThrow(NotFoundException);
    expect(classFindFirst).toHaveBeenCalledWith({
      where: { id: CLASS_A1, schoolId: SCHOOL_A },
      select: expect.any(Object),
    });
  });

  it('succeeds for a class that genuinely belongs to this school', async () => {
    const { service } = makeService();
    const result = await service.getAdminClassPerformanceIntelligence(
      SCHOOL_A,
      CLASS_A1,
    );
    expect(result.class).toEqual({ classId: CLASS_A1, className: 'JHS 3A' });
  });

  it("authorizes every subject registered to the class (ClassSubject), not just one teacher's assignments", async () => {
    const { service, quizAttemptFindMany } = makeService({
      classSubjects: [{ subjectId: 'math' }, { subjectId: 'science' }],
    });
    await service.getAdminClassPerformanceIntelligence(SCHOOL_A, CLASS_A1);
    const args: any = quizAttemptFindMany.mock.calls[0][0];
    expect(new Set(args.where.quiz.subjectId.in)).toEqual(
      new Set(['math', 'science']),
    );
  });
});

describe('PerformanceService.getAdminStudentPerformanceIntelligence — school scoping / privacy', () => {
  it('throws NotFoundException when the student does not belong to this school (cross-school access blocked)', async () => {
    const { service, userFindFirst } = makeService({ student: null });
    await expect(
      service.getAdminStudentPerformanceIntelligence(SCHOOL_A, STUDENT_A1),
    ).rejects.toThrow(NotFoundException);
    expect(userFindFirst).toHaveBeenCalledWith({
      where: { id: STUDENT_A1, schoolId: SCHOOL_A, role: 'STUDENT' },
      select: expect.any(Object),
    });
  });

  it('succeeds for a student who genuinely belongs to this school', async () => {
    const { service } = makeService();
    const result = await service.getAdminStudentPerformanceIntelligence(
      SCHOOL_A,
      STUDENT_A1,
    );
    expect(result.student).toEqual({
      studentId: STUDENT_A1,
      name: 'Ama Mensah',
      studentCode: 'STU-001',
    });
    expect(result.className).toBe('JHS 3A');
  });

  it("does not restrict the student's subjects (Admin sees every subject, unlike Teacher)", async () => {
    const { service, quizAttemptFindMany } = makeService();
    await service.getAdminStudentPerformanceIntelligence(SCHOOL_A, STUDENT_A1);
    const args: any = quizAttemptFindMany.mock.calls[0][0];
    expect(args.where.quiz).toBeUndefined();
  });

  it('never exposes rawScore, maxScore, or teacherId', async () => {
    const { service } = makeService();
    const result = await service.getAdminStudentPerformanceIntelligence(
      SCHOOL_A,
      STUDENT_A1,
    );
    const serialized = JSON.stringify(result);
    expect(serialized).not.toMatch(/rawScore/);
    expect(serialized).not.toMatch(/maxScore/);
    expect(serialized).not.toMatch(/"teacherId"/);
  });
});
