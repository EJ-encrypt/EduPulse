import {
  calculateStudentPerformanceIntelligence,
  buildTimestampedTopicEvidenceRows,
  type TimestampedTopicEvidenceRow,
  type RawAttemptForPerformanceIntelligence,
} from './student-performance-intelligence.util';

function row(
  overrides: Partial<TimestampedTopicEvidenceRow> & {
    attemptId: string;
    submittedAt: Date;
  },
): TimestampedTopicEvidenceRow {
  return {
    subjectId: 'math-subject',
    subjectName: 'Mathematics',
    topicId: 'algebra',
    topicName: 'Algebra',
    marks: 1,
    isCorrect: true,
    ...overrides,
  };
}

function questionRows(
  attemptId: string,
  submittedAt: Date,
  count: number,
  correctCount: number,
  overrides: Partial<TimestampedTopicEvidenceRow> = {},
): TimestampedTopicEvidenceRow[] {
  return Array.from({ length: count }, (_, i) =>
    row({ attemptId, submittedAt, isCorrect: i < correctCount, ...overrides }),
  );
}

const DAY1 = new Date('2026-01-01T00:00:00Z');
const DAY2 = new Date('2026-01-08T00:00:00Z');

describe('calculateStudentPerformanceIntelligence — evidence floor', () => {
  it('classifies a topic below the evidence floor as INSUFFICIENT_DATA, never a fabricated percentage', () => {
    const rows = questionRows('a1', DAY1, 3, 3); // below MIN_TOPIC_QUESTIONS=5
    const result = calculateStudentPerformanceIntelligence(rows);
    const topic = result.subjects[0].topics[0];
    expect(topic.classification).toBe('INSUFFICIENT_DATA');
    expect(topic.performance).toBeNull();
  });

  it('classifies a topic that clears the floor with a real percentage', () => {
    const marked = questionRows('a1', DAY1, 5, 5, { marks: 3 }); // 5 questions, 15 marks, 100%
    const result = calculateStudentPerformanceIntelligence(marked);
    const topic = result.subjects[0].topics[0];
    expect(topic.classification).not.toBe('INSUFFICIENT_DATA');
    expect(topic.performance).toBe(100);
  });
});

describe('calculateStudentPerformanceIntelligence — classification boundaries', () => {
  function topicAtPercentage(pct: number) {
    // 200 questions, 1 mark each, floor comfortably cleared
    const correct = Math.round((pct / 100) * 200);
    const rows = questionRows('a1', DAY1, 200, correct);
    const result = calculateStudentPerformanceIntelligence(rows);
    return result.subjects[0].topics[0];
  }

  it('classifies just below 50% as WEAK', () => {
    const topic = topicAtPercentage(49.5);
    expect(topic.performance).toBeLessThan(50);
    expect(topic.classification).toBe('WEAK');
  });

  it('classifies exactly 50% as DEVELOPING', () => {
    const topic = topicAtPercentage(50);
    expect(topic.performance).toBe(50);
    expect(topic.classification).toBe('DEVELOPING');
  });

  it('classifies just below 70% as DEVELOPING', () => {
    const topic = topicAtPercentage(69.5);
    expect(topic.performance).toBeLessThan(70);
    expect(topic.classification).toBe('DEVELOPING');
  });

  it('classifies exactly 70% as PROFICIENT', () => {
    const topic = topicAtPercentage(70);
    expect(topic.performance).toBe(70);
    expect(topic.classification).toBe('PROFICIENT');
  });

  it('classifies just below 85% as PROFICIENT', () => {
    const topic = topicAtPercentage(84.5);
    expect(topic.performance).toBeLessThan(85);
    expect(topic.classification).toBe('PROFICIENT');
  });

  it('classifies exactly 85% as STRONG', () => {
    const topic = topicAtPercentage(85);
    expect(topic.performance).toBe(85);
    expect(topic.classification).toBe('STRONG');
  });
});

describe('calculateStudentPerformanceIntelligence — subject grouping', () => {
  it('groups topics into their actual relational subject, never inferred from names', () => {
    const rows = [
      ...questionRows('a1', DAY1, 10, 8, {
        subjectId: 'math',
        subjectName: 'Mathematics',
        topicId: 'algebra',
        topicName: 'Algebra',
      }),
      ...questionRows('a2', DAY1, 10, 5, {
        subjectId: 'science',
        subjectName: 'Science',
        topicId: 'forces',
        topicName: 'Forces',
      }),
    ];
    const result = calculateStudentPerformanceIntelligence(rows);
    expect(result.subjects).toHaveLength(2);
    const math = result.subjects.find((s) => s.subjectId === 'math')!;
    const science = result.subjects.find((s) => s.subjectId === 'science')!;
    expect(math.topics.map((t) => t.topicId)).toEqual(['algebra']);
    expect(science.topics.map((t) => t.topicId)).toEqual(['forces']);
  });

  it("pools ALL of a subject's topics together for subject-level classification (not an average of topic percentages)", () => {
    const rows = [
      // topic 1: 100%, topic 2: 0% — a naive average would be 50%, but pooled
      // mark-weighted with unequal marks should NOT simply be 50%
      ...questionRows('a1', DAY1, 5, 5, {
        topicId: 't1',
        topicName: 'Topic 1',
        marks: 1,
      }), // 5/5 marks
      ...questionRows('a1', DAY1, 5, 0, {
        topicId: 't2',
        topicName: 'Topic 2',
        marks: 10,
      }), // 0/50 marks
    ];
    const result = calculateStudentPerformanceIntelligence(rows);
    const subject = result.subjects[0];
    // pooled: 5 earned / 55 available = 9.09%, NOT (100+0)/2 = 50%
    expect(subject.performance).toBeCloseTo((5 / 55) * 100, 1);
  });
});

describe('calculateStudentPerformanceIntelligence — overview', () => {
  it('returns all-zero overview and no subjects for a student with no evidence', () => {
    const result = calculateStudentPerformanceIntelligence([]);
    expect(result.overview).toEqual({
      assessedTopicCount: 0,
      strongCount: 0,
      proficientCount: 0,
      developingCount: 0,
      weakCount: 0,
      insufficientDataCount: 0,
    });
    expect(result.subjects).toEqual([]);
    expect(result.strongAreas).toEqual([]);
    expect(result.focusAreas).toEqual([]);
  });

  it('counts assessedTopicCount as classified topics only, excluding INSUFFICIENT_DATA', () => {
    const rows = [
      ...questionRows('a1', DAY1, 200, 200, {
        topicId: 't1',
        topicName: 'Strong Topic',
      }), // STRONG
      ...questionRows('a2', DAY1, 2, 2, {
        topicId: 't2',
        topicName: 'Sparse Topic',
      }), // below floor
    ];
    const result = calculateStudentPerformanceIntelligence(rows);
    expect(result.overview.strongCount).toBe(1);
    expect(result.overview.insufficientDataCount).toBe(1);
    expect(result.overview.assessedTopicCount).toBe(1);
  });
});

describe('calculateStudentPerformanceIntelligence — strong areas', () => {
  it('includes only sufficiently evidenced STRONG topics, ordered HIGH evidence before MODERATE, then by percentage, then name', () => {
    const rows = [
      // STRONG, HIGH evidence (double floor: >=10 questions, >=20 marks)
      ...questionRows('a1', DAY1, 20, 20, {
        topicId: 'strong-high',
        topicName: 'Strong High',
        marks: 1,
      }),
      // STRONG, MODERATE evidence (floor met but not doubled)
      ...questionRows('a2', DAY1, 5, 5, {
        topicId: 'strong-moderate',
        topicName: 'Strong Moderate',
        marks: 2,
      }),
      // WEAK — must not appear in strongAreas
      ...questionRows('a3', DAY1, 10, 1, {
        topicId: 'weak-topic',
        topicName: 'Weak Topic',
        marks: 1,
      }),
    ];
    const result = calculateStudentPerformanceIntelligence(rows);
    expect(result.strongAreas.map((s) => s.topicId)).toEqual([
      'strong-high',
      'strong-moderate',
    ]);
    expect(result.strongAreas[0].evidenceStrength).toBe('HIGH');
    expect(result.strongAreas[1].evidenceStrength).toBe('MODERATE');
  });

  it('never includes a topic below the evidence floor even if its raw percentage would be 100%', () => {
    const rows = questionRows('a1', DAY1, 2, 2); // 2 questions, below floor of 5
    const result = calculateStudentPerformanceIntelligence(rows);
    expect(result.strongAreas).toEqual([]);
  });
});

describe('calculateStudentPerformanceIntelligence — focus areas and priority', () => {
  it('excludes INSUFFICIENT_DATA topics from focusAreas — they are never treated as weak', () => {
    const rows = questionRows('a1', DAY1, 3, 0); // 0%, but below evidence floor
    const result = calculateStudentPerformanceIntelligence(rows);
    expect(result.focusAreas).toEqual([]);
    expect(result.subjects[0].topics[0].classification).toBe(
      'INSUFFICIENT_DATA',
    );
    expect(result.subjects[0].topics[0].priority).toBeNull();
  });

  it('prioritizes WEAK+HIGH evidence above WEAK+MODERATE, DEVELOPING+HIGH, and DEVELOPING+MODERATE, in that order', () => {
    const rows = [
      ...questionRows('a1', DAY1, 20, 2, {
        topicId: 'weak-high',
        topicName: 'Weak High',
        marks: 1,
      }), // WEAK, HIGH evidence (10%)
      ...questionRows('a2', DAY1, 5, 1, {
        topicId: 'weak-moderate',
        topicName: 'Weak Moderate',
        marks: 2,
      }), // WEAK, MODERATE evidence (20%)
      ...questionRows('a3', DAY1, 20, 11, {
        topicId: 'dev-high',
        topicName: 'Dev High',
        marks: 1,
      }), // DEVELOPING, HIGH evidence (55%)
      ...questionRows('a4', DAY1, 5, 3, {
        topicId: 'dev-moderate',
        topicName: 'Dev Moderate',
        marks: 2,
      }), // DEVELOPING, MODERATE evidence (60%)
      ...questionRows('a5', DAY1, 20, 20, {
        topicId: 'strong',
        topicName: 'Strong',
        marks: 1,
      }), // STRONG — excluded
    ];
    const result = calculateStudentPerformanceIntelligence(rows);
    expect(result.focusAreas.map((f) => f.topicId)).toEqual([
      'weak-high',
      'weak-moderate',
      'dev-high',
      'dev-moderate',
    ]);
    expect(
      result.focusAreas.find((f) => f.topicId === 'weak-high')!.priority,
    ).toBe('HIGH');
    expect(
      result.focusAreas.find((f) => f.topicId === 'dev-moderate')!.priority,
    ).toBe('MEDIUM');
  });

  it('assigns topic-level priority HIGH/MEDIUM/LOW/null matching WEAK/DEVELOPING/PROFICIENT-STRONG/INSUFFICIENT_DATA', () => {
    const rows = [
      ...questionRows('a1', DAY1, 20, 2, {
        topicId: 'weak',
        topicName: 'Weak',
        marks: 1,
      }),
      ...questionRows('a2', DAY1, 20, 11, {
        topicId: 'dev',
        topicName: 'Dev',
        marks: 1,
      }),
      ...questionRows('a3', DAY1, 20, 15, {
        topicId: 'prof',
        topicName: 'Prof',
        marks: 1,
      }),
      ...questionRows('a4', DAY1, 3, 3, {
        topicId: 'insufficient',
        topicName: 'Insufficient',
        marks: 1,
      }),
    ];
    const result = calculateStudentPerformanceIntelligence(rows);
    const byId = Object.fromEntries(
      result.subjects[0].topics.map((t) => [t.topicId, t]),
    );
    expect(byId['weak'].priority).toBe('HIGH');
    expect(byId['dev'].priority).toBe('MEDIUM');
    expect(byId['prof'].priority).toBe('LOW');
    expect(byId['insufficient'].priority).toBeNull();
  });
});

describe('calculateStudentPerformanceIntelligence — trend', () => {
  it('reports INSUFFICIENT_DATA trend with only one distinct attempt', () => {
    const rows = questionRows('a1', DAY1, 10, 8);
    const result = calculateStudentPerformanceIntelligence(rows);
    expect(result.subjects[0].topics[0].trend).toBe('INSUFFICIENT_DATA');
  });

  it('reports IMPROVING when the later half scores higher than the earlier half', () => {
    const rows = [
      ...questionRows('a1', DAY1, 10, 3), // earlier: 30%
      ...questionRows('a2', DAY2, 10, 8), // later: 80%
    ];
    const result = calculateStudentPerformanceIntelligence(rows);
    expect(result.subjects[0].topics[0].trend).toBe('IMPROVING');
  });

  it('reports DECLINING when the later half scores lower than the earlier half', () => {
    const rows = [
      ...questionRows('a1', DAY1, 10, 8), // earlier: 80%
      ...questionRows('a2', DAY2, 10, 3), // later: 30%
    ];
    const result = calculateStudentPerformanceIntelligence(rows);
    expect(result.subjects[0].topics[0].trend).toBe('DECLINING');
  });

  it('reports STABLE when both halves score identically', () => {
    const rows = [
      ...questionRows('a1', DAY1, 10, 5),
      ...questionRows('a2', DAY2, 10, 5),
    ];
    const result = calculateStudentPerformanceIntelligence(rows);
    expect(result.subjects[0].topics[0].trend).toBe('STABLE');
  });

  it('reports INSUFFICIENT_DATA trend when one half does not clear the evidence floor, even with 2+ attempts', () => {
    const rows = [
      ...questionRows('a1', DAY1, 10, 8), // clears floor
      ...questionRows('a2', DAY2, 2, 1), // does not clear floor
    ];
    const result = calculateStudentPerformanceIntelligence(rows);
    expect(result.subjects[0].topics[0].trend).toBe('INSUFFICIENT_DATA');
  });

  it('computes subject-level trend independently from pooled subject rows, not from topic trends', () => {
    const rows = [
      ...questionRows('a1', DAY1, 10, 3, { topicId: 't1', topicName: 'T1' }),
      ...questionRows('a1', DAY1, 10, 3, { topicId: 't2', topicName: 'T2' }),
      ...questionRows('a2', DAY2, 10, 8, { topicId: 't1', topicName: 'T1' }),
      ...questionRows('a2', DAY2, 10, 8, { topicId: 't2', topicName: 'T2' }),
    ];
    const result = calculateStudentPerformanceIntelligence(rows);
    expect(result.subjects[0].trend).toBe('IMPROVING');
  });
});

describe('buildTimestampedTopicEvidenceRows', () => {
  function attempt(
    overrides: Partial<RawAttemptForPerformanceIntelligence> = {},
  ): RawAttemptForPerformanceIntelligence {
    return {
      id: 'attempt-1',
      submittedAt: DAY1,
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

  it('skips questions with no topic classification', () => {
    const attempts = [
      attempt({
        answers: [
          {
            selectedAnswer: 1,
            question: {
              marks: 2,
              correctAnswer: 1,
              topicId: null,
              topic: null,
            },
          },
        ],
      }),
    ];
    const rows = buildTimestampedTopicEvidenceRows(attempts);
    expect(rows).toEqual([]);
  });

  it('flattens a classified, answered question into one row with attempt/subject/topic metadata', () => {
    const rows = buildTimestampedTopicEvidenceRows([attempt()]);
    expect(rows).toEqual([
      {
        attemptId: 'attempt-1',
        submittedAt: DAY1,
        subjectId: 'math',
        subjectName: 'Mathematics',
        topicId: 'algebra',
        topicName: 'Algebra',
        marks: 2,
        isCorrect: true,
      },
    ]);
  });
});
