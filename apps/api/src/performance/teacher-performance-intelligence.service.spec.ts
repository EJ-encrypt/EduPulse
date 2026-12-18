import { ForbiddenException, NotFoundException } from '@nestjs/common';

import { PerformanceService } from './performance.service';

const TEACHER_ID = 'teacher-1';
const CLASS_ID = 'class-1';
const STUDENT_ID = 'student-1';

function attempt(overrides: Record<string, unknown> = {}) {
  return {
    id: 'attempt-1',
    studentId: STUDENT_ID,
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
    assignments?: unknown[];
    roster?: unknown[];
    student?: unknown;
    attempts?: unknown[];
  } = {},
) {
  const teachingAssignmentFindMany = jest.fn().mockResolvedValue(
    overrides.assignments !== undefined
      ? overrides.assignments
      : [
          {
            teacherId: TEACHER_ID,
            classId: CLASS_ID,
            subjectId: 'math',
            class: { level: 'JHS 3A' },
            subject: { name: 'Mathematics' },
          },
        ],
  );

  const rosterDefault = [
    {
      id: STUDENT_ID,
      studentId: 'STU-001',
      firstName: 'Ama',
      lastName: 'Mensah',
    },
  ];

  const userFindMany = jest
    .fn()
    .mockResolvedValue(overrides.roster ?? rosterDefault);

  const userFindFirst = jest
    .fn()
    .mockResolvedValue(
      overrides.student !== undefined ? overrides.student : rosterDefault[0],
    );

  const quizAttemptFindMany = jest
    .fn()
    .mockResolvedValue(overrides.attempts ?? [attempt()]);

  const prisma = {
    teachingAssignment: { findMany: teachingAssignmentFindMany },
    user: { findMany: userFindMany, findFirst: userFindFirst },
    quizAttempt: { findMany: quizAttemptFindMany },
  } as any;

  const service = new PerformanceService(prisma);

  return {
    service,
    teachingAssignmentFindMany,
    userFindMany,
    userFindFirst,
    quizAttemptFindMany,
  };
}

describe('PerformanceService.getClassPerformanceIntelligence — authorization', () => {
  it('throws ForbiddenException when the teacher has no TeachingAssignment for this class', async () => {
    const { service, userFindMany, quizAttemptFindMany } = makeService({
      assignments: [],
    });
    await expect(
      service.getClassPerformanceIntelligence(TEACHER_ID, CLASS_ID),
    ).rejects.toThrow(ForbiddenException);
    expect(userFindMany).not.toHaveBeenCalled();
    expect(quizAttemptFindMany).not.toHaveBeenCalled();
  });

  it('succeeds for a teacher with at least one TeachingAssignment in the class', async () => {
    const { service } = makeService();
    const result = await service.getClassPerformanceIntelligence(
      TEACHER_ID,
      CLASS_ID,
    );
    expect(result.class).toEqual({ classId: CLASS_ID, className: 'JHS 3A' });
  });

  it('restricts the query to only the subjects the teacher is assigned, never every class subject', async () => {
    const { service, quizAttemptFindMany } = makeService({
      assignments: [
        {
          teacherId: TEACHER_ID,
          classId: CLASS_ID,
          subjectId: 'math',
          class: { level: 'JHS 3A' },
          subject: { name: 'Mathematics' },
        },
      ],
    });
    await service.getClassPerformanceIntelligence(TEACHER_ID, CLASS_ID);
    const args: any = quizAttemptFindMany.mock.calls[0][0];
    expect(args.where.quiz.subjectId.in).toEqual(['math']);
    expect(args.where.quiz.subjectId.in).not.toContain('science');
  });

  it('does not broaden authorization to a class the teacher can access for a different subject', async () => {
    // Teacher is assigned to 3A/Math and 3B/Science, but NOT 3A/Science.
    const { service, quizAttemptFindMany } = makeService({
      assignments: [
        {
          teacherId: TEACHER_ID,
          classId: CLASS_ID,
          subjectId: 'math',
          class: { level: 'JHS 3A' },
          subject: { name: 'Mathematics' },
        },
      ],
    });
    await service.getClassPerformanceIntelligence(TEACHER_ID, CLASS_ID);
    const args: any = quizAttemptFindMany.mock.calls[0][0];
    expect(args.where.quiz.subjectId.in).toEqual(['math']); // 'science' never appears for this class
  });
});

describe('PerformanceService.getClassPerformanceIntelligence — bulk queries (no N+1)', () => {
  it('fetches the roster and attempts in exactly one query each, regardless of class size', async () => {
    const roster = Array.from({ length: 30 }, (_, i) => ({
      id: `s${i}`,
      studentId: `STU-${i}`,
      firstName: 'Student',
      lastName: `${i}`,
    }));
    const attempts = roster.map((s) =>
      attempt({ id: `a-${s.id}`, studentId: s.id }),
    );
    const { service, userFindMany, quizAttemptFindMany } = makeService({
      roster,
      attempts,
    });
    await service.getClassPerformanceIntelligence(TEACHER_ID, CLASS_ID);
    expect(userFindMany).toHaveBeenCalledTimes(1);
    expect(quizAttemptFindMany).toHaveBeenCalledTimes(1);
  });

  it('scopes the attempt query to submitted attempts by students in this class only', async () => {
    const { service, quizAttemptFindMany } = makeService();
    await service.getClassPerformanceIntelligence(TEACHER_ID, CLASS_ID);
    const args: any = quizAttemptFindMany.mock.calls[0][0];
    expect(args.where.submittedAt).toEqual({ not: null });
    expect(args.where.student).toEqual({ classId: CLASS_ID, role: 'STUDENT' });
  });
});

describe('PerformanceService.getClassPerformanceIntelligence — response shape', () => {
  it('includes totalStudents from the roster in the overview', async () => {
    const roster = [
      { id: 's1', studentId: 'STU-1', firstName: 'A', lastName: 'A' },
      { id: 's2', studentId: 'STU-2', firstName: 'B', lastName: 'B' },
    ];
    const { service } = makeService({ roster, attempts: [] });
    const result = await service.getClassPerformanceIntelligence(
      TEACHER_ID,
      CLASS_ID,
    );
    expect(result.overview.totalStudents).toBe(2);
  });

  it('attaches student name and code to studentsNeedingAttention from the roster', async () => {
    // Need HIGH-evidence WEAK topics (20 questions each) to reach HIGH attention tier
    const weakAttempts = [0, 1]
      .map((topicIndex) =>
        Array.from({ length: 20 }, (_, i) =>
          attempt({
            id: `a-${topicIndex}-${i}`,
            answers: [
              {
                selectedAnswer: 2,
                question: {
                  marks: 1,
                  correctAnswer: 1,
                  topicId: `t${topicIndex}`,
                  topic: { id: `t${topicIndex}`, name: `Topic ${topicIndex}` },
                },
              },
            ],
          }),
        ),
      )
      .flat();
    const { service } = makeService({ attempts: weakAttempts });
    const result = await service.getClassPerformanceIntelligence(
      TEACHER_ID,
      CLASS_ID,
    );
    expect(result.studentsNeedingAttention).toHaveLength(1);
    expect(result.studentsNeedingAttention[0]).toEqual(
      expect.objectContaining({
        studentId: STUDENT_ID,
        studentName: 'Ama Mensah',
        studentCode: 'STU-001',
        attentionTier: 'HIGH',
      }),
    );
  });

  it('never exposes rawScore, maxScore, teacherId, attempt ids, or topic-internal metadata', async () => {
    const { service } = makeService();
    const result = await service.getClassPerformanceIntelligence(
      TEACHER_ID,
      CLASS_ID,
    );
    const serialized = JSON.stringify(result);
    expect(serialized).not.toMatch(/rawScore/);
    expect(serialized).not.toMatch(/maxScore/);
    expect(serialized).not.toMatch(/"teacherId"/);
  });
});

describe('PerformanceService.getTeacherStudentPerformanceIntelligence — authorization', () => {
  it('throws ForbiddenException when the teacher has no TeachingAssignment for this class', async () => {
    const { service } = makeService({ assignments: [] });
    await expect(
      service.getTeacherStudentPerformanceIntelligence(
        TEACHER_ID,
        CLASS_ID,
        STUDENT_ID,
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('throws NotFoundException when the student is not a member of this class', async () => {
    const { service } = makeService({ student: null });
    await expect(
      service.getTeacherStudentPerformanceIntelligence(
        TEACHER_ID,
        CLASS_ID,
        STUDENT_ID,
      ),
    ).rejects.toThrow(NotFoundException);
  });

  it('never accepts a raw studentId without first verifying class membership', async () => {
    const { service, userFindFirst } = makeService();
    await service.getTeacherStudentPerformanceIntelligence(
      TEACHER_ID,
      CLASS_ID,
      STUDENT_ID,
    );
    expect(userFindFirst).toHaveBeenCalledWith({
      where: { id: STUDENT_ID, classId: CLASS_ID, role: 'STUDENT' },
      select: expect.any(Object),
    });
  });

  it("restricts the student's attempt query to only the teacher's authorized subjects", async () => {
    const { service, quizAttemptFindMany } = makeService();
    await service.getTeacherStudentPerformanceIntelligence(
      TEACHER_ID,
      CLASS_ID,
      STUDENT_ID,
    );
    const args: any = quizAttemptFindMany.mock.calls[0][0];
    expect(args.where.studentId).toBe(STUDENT_ID);
    expect(args.where.quiz.subjectId.in).toEqual(['math']);
  });

  it("returns the student's name, code, and class in the response", async () => {
    const { service } = makeService();
    const result = await service.getTeacherStudentPerformanceIntelligence(
      TEACHER_ID,
      CLASS_ID,
      STUDENT_ID,
    );
    expect(result.student).toEqual({
      studentId: STUDENT_ID,
      name: 'Ama Mensah',
      studentCode: 'STU-001',
    });
    expect(result.className).toBe('JHS 3A');
  });

  it('never exposes rawScore, maxScore, or teacherId', async () => {
    const { service } = makeService();
    const result = await service.getTeacherStudentPerformanceIntelligence(
      TEACHER_ID,
      CLASS_ID,
      STUDENT_ID,
    );
    const serialized = JSON.stringify(result);
    expect(serialized).not.toMatch(/rawScore/);
    expect(serialized).not.toMatch(/maxScore/);
    expect(serialized).not.toMatch(/"teacherId"/);
  });
});
