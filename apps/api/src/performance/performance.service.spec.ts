import { PerformanceService } from './performance.service';

const STUDENT_ID = 'student-1';

function attempt(overrides: Record<string, unknown> = {}) {
  return {
    id: 'attempt-1',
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

function makeService(attempts: unknown[] = [attempt()]) {
  const quizAttemptFindMany = jest.fn().mockResolvedValue(attempts);
  const prisma = { quizAttempt: { findMany: quizAttemptFindMany } } as any;
  const service = new PerformanceService(prisma);
  return { service, quizAttemptFindMany };
}

describe('PerformanceService.getStudentPerformanceIntelligence', () => {
  it('returns an all-zero, empty-state result for a student with no submitted attempts', async () => {
    const { service } = makeService([]);
    const result = await service.getStudentPerformanceIntelligence(STUDENT_ID);
    expect(result.subjects).toEqual([]);
    expect(result.overview.assessedTopicCount).toBe(0);
    expect(result.strongAreas).toEqual([]);
    expect(result.focusAreas).toEqual([]);
  });

  it("fetches the student's submitted attempts in exactly one bulk query (no N+1)", async () => {
    const { service, quizAttemptFindMany } = makeService();
    await service.getStudentPerformanceIntelligence(STUDENT_ID);
    expect(quizAttemptFindMany).toHaveBeenCalledTimes(1);
  });

  it("scopes the query to this student's own submitted attempts only", async () => {
    const { service, quizAttemptFindMany } = makeService();
    await service.getStudentPerformanceIntelligence(STUDENT_ID);
    const args: any = quizAttemptFindMany.mock.calls[0][0];
    expect(args.where.studentId).toBe(STUDENT_ID);
    expect(args.where.submittedAt).toEqual({ not: null });
  });

  it('returns real classification data derived from the fetched attempts', async () => {
    const attempts = Array.from({ length: 10 }, (_, i) =>
      attempt({
        id: `a${i}`,
        answers: [
          {
            selectedAnswer: 1,
            question: {
              marks: 1,
              correctAnswer: 1,
              topicId: 'algebra',
              topic: { id: 'algebra', name: 'Algebra' },
            },
          },
        ],
      }),
    );
    const { service } = makeService(attempts);
    const result = await service.getStudentPerformanceIntelligence(STUDENT_ID);
    expect(result.subjects[0].subjectId).toBe('math');
    expect(result.subjects[0].topics[0].performance).toBe(100);
  });
});
