import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';

import { PracticeService, normaliseSubject } from './practice.service';

const question = (id: string, correctAnswer = 2) => ({
  id,
  subject: 'Mathematics',
  topic: 'Fractions',
  year: null,
  number: null,
  question: `Q ${id}`,
  optionA: 'a',
  optionB: 'b',
  optionC: 'c',
  optionD: 'd',
  correctAnswer,
  explanation: 'because',
  isSample: true,
  createdAt: new Date(),
  updatedAt: new Date(),
});

function makePrisma() {
  return {
    user: { findUnique: jest.fn().mockResolvedValue({ classId: 'class-1' }) },
    classSubject: {
      findMany: jest.fn().mockResolvedValue([{ subject: { id: 'sub-maths', name: 'Mathematics' } }]),
    },
    pastQuestion: {
      groupBy: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
    },
    practiceAttempt: {
      create: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      findMany: jest.fn(),
    },
    subject: { findUnique: jest.fn() },
  };
}

describe('PracticeService', () => {
  let prisma: ReturnType<typeof makePrisma>;
  let service: PracticeService;

  beforeEach(() => {
    prisma = makePrisma();
    service = new PracticeService(prisma as any);
  });

  it('normalises common subject aliases', () => {
    expect(normaliseSubject(' Integrated Science ')).toBe('science');
    expect(normaliseSubject('English')).toBe('english language');
    expect(normaliseSubject('Mathematics')).toBe('mathematics');
  });

  it('refuses a subject outside the student’s class', async () => {
    await expect(
      service.start('stu-1', { subjectId: 'sub-other' } as any),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('starts a session without revealing answers', async () => {
    prisma.pastQuestion.findMany
      .mockResolvedValueOnce([{ subject: 'Mathematics' }])
      .mockResolvedValueOnce([question('q1'), question('q2'), question('q3')]);
    prisma.practiceAttempt.create.mockImplementation(({ data }: any) => ({ id: 'att-1', ...data }));

    const session = await service.start('stu-1', { subjectId: 'sub-maths', topic: 'Fractions', count: 2 });

    expect(session.questions).toHaveLength(2);
    expect(JSON.stringify(session)).not.toContain('correctAnswer');
    expect(prisma.practiceAttempt.create.mock.calls[0][0].data.totalQuestions).toBe(2);
  });

  it('reports when a selection has no questions', async () => {
    prisma.pastQuestion.findMany.mockResolvedValueOnce([]);
    await expect(
      service.start('stu-1', { subjectId: 'sub-maths' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('scores an answer once; repeating it does not change the score', async () => {
    const attempt = {
      id: 'att-1',
      studentId: 'stu-1',
      questionIds: ['q1'],
      answers: [] as any[],
      submittedAt: null,
    };
    prisma.practiceAttempt.findUnique.mockResolvedValue(attempt);
    prisma.pastQuestion.findUnique.mockResolvedValue(question('q1', 2));

    const first = await service.answer('stu-1', 'att-1', { questionId: 'q1', selectedAnswer: 2 });
    expect(first).toMatchObject({ correct: true, correctAnswer: 2 });
    expect(prisma.practiceAttempt.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ score: 1 }) }),
    );

    attempt.answers = [{ questionId: 'q1', selected: 2, correct: true }];
    prisma.practiceAttempt.update.mockClear();
    const again = await service.answer('stu-1', 'att-1', { questionId: 'q1', selectedAnswer: 3 });
    expect(again.selected).toBe(2);
    expect(prisma.practiceAttempt.update).not.toHaveBeenCalled();
  });

  it('rejects questions from outside the session and other students’ sessions', async () => {
    prisma.practiceAttempt.findUnique.mockResolvedValue({
      id: 'att-1',
      studentId: 'stu-1',
      questionIds: ['q1'],
      answers: [],
      submittedAt: null,
    });
    await expect(
      service.answer('stu-1', 'att-1', { questionId: 'q9', selectedAnswer: 1 }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      service.answer('stu-2', 'att-1', { questionId: 'q1', selectedAnswer: 1 }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('hides answers to unanswered questions until the session is finished', async () => {
    prisma.practiceAttempt.findUnique.mockResolvedValue({
      id: 'att-1',
      studentId: 'stu-1',
      subjectId: 'sub-maths',
      topic: null,
      questionIds: ['q1', 'q2'],
      answers: [{ questionId: 'q1', selected: 1, correct: false }],
      score: 0,
      totalQuestions: 2,
      startedAt: new Date(),
      submittedAt: null,
    });
    prisma.pastQuestion.findMany.mockResolvedValue([question('q1'), question('q2')]);

    const review = await service.review('stu-1', 'att-1');

    expect(review.questions[0].correctAnswer).toBe(2);
    expect(review.questions[1].correctAnswer).toBeNull();
    expect(review.questions[1].explanation).toBeNull();
  });
});
