import {
  aggregateTopicPerformance,
  buildTopicEvidenceRows,
  RawAttemptForTopicPerformance,
} from './topic-performance.util';

const ALGEBRA = {
  id: 'topic-algebra',
  name: 'Algebra',
  isActive: true,
};

const GEOMETRY_INACTIVE = {
  id: 'topic-geometry',
  name: 'Geometry',
  isActive: false,
};

function attempt(
  quizId: string,
  answers: RawAttemptForTopicPerformance['answers'],
): RawAttemptForTopicPerformance {
  return { quizId, answers };
}

function answer(opts: {
  selectedAnswer: number;
  correctAnswer: number;
  marks: number;
  topicId: string | null;
  topic: typeof ALGEBRA | typeof GEOMETRY_INACTIVE | null;
}) {
  return {
    selectedAnswer: opts.selectedAnswer,
    question: {
      marks: opts.marks,
      correctAnswer: opts.correctAnswer,
      topicId: opts.topicId,
      topic: opts.topic,
    },
  };
}

describe('topic-performance aggregation', () => {
  it('Test 1: one topic, enough evidence, all correct -> 100% STRONG', () => {
    const attempts = [
      attempt('quiz-1', [
        answer({
          selectedAnswer: 1,
          correctAnswer: 1,
          marks: 2,
          topicId: ALGEBRA.id,
          topic: ALGEBRA,
        }),
        answer({
          selectedAnswer: 1,
          correctAnswer: 1,
          marks: 2,
          topicId: ALGEBRA.id,
          topic: ALGEBRA,
        }),
        answer({
          selectedAnswer: 1,
          correctAnswer: 1,
          marks: 2,
          topicId: ALGEBRA.id,
          topic: ALGEBRA,
        }),
        answer({
          selectedAnswer: 1,
          correctAnswer: 1,
          marks: 2,
          topicId: ALGEBRA.id,
          topic: ALGEBRA,
        }),
        answer({
          selectedAnswer: 1,
          correctAnswer: 1,
          marks: 2,
          topicId: ALGEBRA.id,
          topic: ALGEBRA,
        }),
      ]),
    ];

    const topics = aggregateTopicPerformance(buildTopicEvidenceRows(attempts));

    expect(topics).toHaveLength(1);
    expect(topics[0].percentage).toBe(100);
    expect(topics[0].classification).toBe('STRONG');
    expect(topics[0].marksEarned).toBe(10);
    expect(topics[0].marksAvailable).toBe(10);
  });

  it('Test 2: one topic, enough evidence, mixed correctness -> pooled percentage', () => {
    const attempts = [
      attempt('quiz-1', [
        answer({
          selectedAnswer: 1,
          correctAnswer: 1,
          marks: 2,
          topicId: ALGEBRA.id,
          topic: ALGEBRA,
        }),
        answer({
          selectedAnswer: 1,
          correctAnswer: 1,
          marks: 2,
          topicId: ALGEBRA.id,
          topic: ALGEBRA,
        }),
        answer({
          selectedAnswer: 1,
          correctAnswer: 1,
          marks: 2,
          topicId: ALGEBRA.id,
          topic: ALGEBRA,
        }),
        answer({
          selectedAnswer: 2,
          correctAnswer: 1,
          marks: 2,
          topicId: ALGEBRA.id,
          topic: ALGEBRA,
        }),
        answer({
          selectedAnswer: 2,
          correctAnswer: 1,
          marks: 2,
          topicId: ALGEBRA.id,
          topic: ALGEBRA,
        }),
      ]),
    ];

    const topics = aggregateTopicPerformance(buildTopicEvidenceRows(attempts));

    expect(topics[0].marksEarned).toBe(6);
    expect(topics[0].marksAvailable).toBe(10);
    expect(topics[0].percentage).toBe(60);
    expect(topics[0].classification).toBe('DEVELOPING');
  });

  it('Test 3: different question marks -> marks, not question count, drive the percentage', () => {
    const attempts = [
      attempt('quiz-1', [
        answer({
          selectedAnswer: 1,
          correctAnswer: 1,
          marks: 1,
          topicId: ALGEBRA.id,
          topic: ALGEBRA,
        }), // correct
        answer({
          selectedAnswer: 1,
          correctAnswer: 1,
          marks: 1,
          topicId: ALGEBRA.id,
          topic: ALGEBRA,
        }), // correct
        answer({
          selectedAnswer: 2,
          correctAnswer: 1,
          marks: 4,
          topicId: ALGEBRA.id,
          topic: ALGEBRA,
        }), // wrong
        answer({
          selectedAnswer: 1,
          correctAnswer: 1,
          marks: 3,
          topicId: ALGEBRA.id,
          topic: ALGEBRA,
        }), // correct
        answer({
          selectedAnswer: 2,
          correctAnswer: 1,
          marks: 3,
          topicId: ALGEBRA.id,
          topic: ALGEBRA,
        }), // wrong
      ]),
    ];

    const topics = aggregateTopicPerformance(buildTopicEvidenceRows(attempts));

    // 3 of 5 questions correct (60% by count) but only 5 of 12 marks earned.
    expect(topics[0].marksEarned).toBe(5);
    expect(topics[0].marksAvailable).toBe(12);
    expect(topics[0].percentage).toBeCloseTo(41.67, 2);
    expect(topics[0].percentage).not.toBe(60);
  });

  it('Test 4: multiple quizzes with different topic question counts -> pooled across quizzes, not averaged', () => {
    const attempts = [
      attempt('quiz-1', [
        answer({
          selectedAnswer: 1,
          correctAnswer: 1,
          marks: 1,
          topicId: ALGEBRA.id,
          topic: ALGEBRA,
        }), // correct, +1
        answer({
          selectedAnswer: 1,
          correctAnswer: 1,
          marks: 1,
          topicId: ALGEBRA.id,
          topic: ALGEBRA,
        }), // correct, +1
        answer({
          selectedAnswer: 2,
          correctAnswer: 1,
          marks: 3,
          topicId: ALGEBRA.id,
          topic: ALGEBRA,
        }), // wrong
      ]), // quiz-1 Algebra: 2/5 marks
      attempt('quiz-2', [
        answer({
          selectedAnswer: 1,
          correctAnswer: 1,
          marks: 8,
          topicId: ALGEBRA.id,
          topic: ALGEBRA,
        }), // correct, +8
        answer({
          selectedAnswer: 2,
          correctAnswer: 1,
          marks: 2,
          topicId: ALGEBRA.id,
          topic: ALGEBRA,
        }), // wrong
      ]), // quiz-2 Algebra: 8/10 marks
    ];

    const topics = aggregateTopicPerformance(buildTopicEvidenceRows(attempts));

    expect(topics[0].marksEarned).toBe(10);
    expect(topics[0].marksAvailable).toBe(15);
    expect(topics[0].percentage).toBeCloseTo(66.67, 2); // not the naive average of 40% and 80% (60%)
    expect(topics[0].quizzesIncluded).toBe(2);
  });

  it('Test 5: below evidence threshold -> INSUFFICIENT_DATA, no percentage', () => {
    const attempts = [
      attempt('quiz-1', [
        answer({
          selectedAnswer: 1,
          correctAnswer: 1,
          marks: 1,
          topicId: ALGEBRA.id,
          topic: ALGEBRA,
        }),
        answer({
          selectedAnswer: 1,
          correctAnswer: 1,
          marks: 1,
          topicId: ALGEBRA.id,
          topic: ALGEBRA,
        }),
      ]),
    ];

    const topics = aggregateTopicPerformance(buildTopicEvidenceRows(attempts));

    expect(topics[0].classification).toBe('INSUFFICIENT_DATA');
    expect(topics[0].percentage).toBeNull();
    expect(topics[0].confidence).toBe('INSUFFICIENT');
  });

  it('Test 6: unclassified question (topicId null) does not enter the topic denominator', () => {
    const attempts = [
      attempt('quiz-1', [
        answer({
          selectedAnswer: 1,
          correctAnswer: 1,
          marks: 5,
          topicId: ALGEBRA.id,
          topic: ALGEBRA,
        }),
        answer({
          selectedAnswer: 1,
          correctAnswer: 1,
          marks: 99,
          topicId: null,
          topic: null,
        }),
      ]),
    ];

    const rows = buildTopicEvidenceRows(attempts);

    expect(rows).toHaveLength(1);
    expect(rows[0].topicId).toBe(ALGEBRA.id);

    const topics = aggregateTopicPerformance(rows);
    expect(topics).toHaveLength(1);
    expect(topics[0].marksAvailable).toBe(5);
  });

  it('Test 7: a skipped question (no StudentAnswer row) contributes nothing', () => {
    // submitQuiz only ever creates a StudentAnswer row for answers the
    // client actually submitted, so a skipped question is simply absent
    // from `attempt.answers` here — never present with a null selection.
    const attempts = [
      attempt('quiz-1', [
        answer({
          selectedAnswer: 1,
          correctAnswer: 1,
          marks: 3,
          topicId: ALGEBRA.id,
          topic: ALGEBRA,
        }),
      ]),
    ];

    const topics = aggregateTopicPerformance(buildTopicEvidenceRows(attempts));

    expect(topics[0].questionsAnswered).toBe(1);
    expect(topics[0].marksAvailable).toBe(3);
  });

  it('Test 8: multiple Practice attempts on one quiz -> quizzesIncluded counts distinct quizzes only', () => {
    const attempts = [
      attempt('quiz-1', [
        answer({
          selectedAnswer: 1,
          correctAnswer: 1,
          marks: 1,
          topicId: ALGEBRA.id,
          topic: ALGEBRA,
        }),
      ]),
      attempt('quiz-1', [
        answer({
          selectedAnswer: 1,
          correctAnswer: 1,
          marks: 1,
          topicId: ALGEBRA.id,
          topic: ALGEBRA,
        }),
      ]),
      attempt('quiz-1', [
        answer({
          selectedAnswer: 1,
          correctAnswer: 1,
          marks: 1,
          topicId: ALGEBRA.id,
          topic: ALGEBRA,
        }),
      ]),
      attempt('quiz-2', [
        answer({
          selectedAnswer: 1,
          correctAnswer: 1,
          marks: 1,
          topicId: ALGEBRA.id,
          topic: ALGEBRA,
        }),
      ]),
    ];

    const topics = aggregateTopicPerformance(buildTopicEvidenceRows(attempts));

    expect(topics[0].questionsAnswered).toBe(4); // all 4 submitted attempts contribute evidence
    expect(topics[0].quizzesIncluded).toBe(2); // but only 2 distinct quizzes
  });

  it('Test 9: inactive topic with historical questions remains analyzable', () => {
    const attempts = [
      attempt('quiz-1', [
        answer({
          selectedAnswer: 1,
          correctAnswer: 1,
          marks: 5,
          topicId: GEOMETRY_INACTIVE.id,
          topic: GEOMETRY_INACTIVE,
        }),
        answer({
          selectedAnswer: 1,
          correctAnswer: 1,
          marks: 5,
          topicId: GEOMETRY_INACTIVE.id,
          topic: GEOMETRY_INACTIVE,
        }),
        answer({
          selectedAnswer: 1,
          correctAnswer: 1,
          marks: 5,
          topicId: GEOMETRY_INACTIVE.id,
          topic: GEOMETRY_INACTIVE,
        }),
        answer({
          selectedAnswer: 1,
          correctAnswer: 1,
          marks: 5,
          topicId: GEOMETRY_INACTIVE.id,
          topic: GEOMETRY_INACTIVE,
        }),
        answer({
          selectedAnswer: 1,
          correctAnswer: 1,
          marks: 5,
          topicId: GEOMETRY_INACTIVE.id,
          topic: GEOMETRY_INACTIVE,
        }),
      ]),
    ];

    const topics = aggregateTopicPerformance(buildTopicEvidenceRows(attempts));

    expect(topics).toHaveLength(1);
    expect(topics[0].topicIsActive).toBe(false);
    expect(topics[0].percentage).toBe(100);
    expect(topics[0].classification).toBe('STRONG');
  });

  it('Test 10: no eligible data -> empty topics, never a false 0%', () => {
    const topics = aggregateTopicPerformance(buildTopicEvidenceRows([]));

    expect(topics).toEqual([]);
  });
});
