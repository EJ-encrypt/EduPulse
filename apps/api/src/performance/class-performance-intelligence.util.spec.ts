import {
  calculateClassPerformanceIntelligence,
  buildClassTimestampedTopicEvidenceRows,
  type ClassTimestampedTopicEvidenceRow,
  type RawAttemptForClassPerformanceIntelligence,
} from './class-performance-intelligence.util';

function row(
  overrides: Partial<ClassTimestampedTopicEvidenceRow> & {
    attemptId: string;
    studentId: string;
    submittedAt: Date;
  },
): ClassTimestampedTopicEvidenceRow {
  return {
    subjectId: 'math',
    subjectName: 'Mathematics',
    topicId: 'algebra',
    topicName: 'Algebra',
    marks: 1,
    isCorrect: true,
    ...overrides,
  };
}

function studentQuestionRows(
  studentId: string,
  attemptId: string,
  submittedAt: Date,
  count: number,
  correctCount: number,
  overrides: Partial<ClassTimestampedTopicEvidenceRow> = {},
): ClassTimestampedTopicEvidenceRow[] {
  return Array.from({ length: count }, (_, i) =>
    row({
      studentId,
      attemptId,
      submittedAt,
      isCorrect: i < correctCount,
      ...overrides,
    }),
  );
}

const DAY1 = new Date('2026-01-01T00:00:00Z');
const DAY2 = new Date('2026-01-08T00:00:00Z');

describe('calculateClassPerformanceIntelligence — pooled class aggregation', () => {
  it('pools marks across every student rather than averaging individual percentages', () => {
    const rows = [
      // student A: 8/10 (80%), student B: 2/10 (20%), student C: 9/10 (90%)
      ...studentQuestionRows('a', 'att-a', DAY1, 10, 8),
      ...studentQuestionRows('b', 'att-b', DAY1, 10, 2),
      ...studentQuestionRows('c', 'att-c', DAY1, 10, 9),
    ];
    const result = calculateClassPerformanceIntelligence(rows);
    const topic = result.subjects[0].topics[0];
    // naive average of percentages = (80+20+90)/3 = 63.33; pooled = 19/30 = 63.33 too here,
    // so use unequal marks to actually distinguish the two models
    expect(topic.performance).toBeCloseTo((19 / 30) * 100, 1);
  });

  it('produces a genuinely different result from a naive percentage average when marks are unequal', () => {
    const rows = [
      ...studentQuestionRows('a', 'att-a', DAY1, 5, 5, { marks: 1 }), // 5/5 marks, 100%
      ...studentQuestionRows('b', 'att-b', DAY1, 5, 0, { marks: 10 }), // 0/50 marks, 0%
    ];
    const result = calculateClassPerformanceIntelligence(rows);
    const topic = result.subjects[0].topics[0];
    const naiveAverage = (100 + 0) / 2; // 50
    const pooled = (5 / 55) * 100; // 9.09
    expect(topic.performance).toBeCloseTo(pooled, 1);
    expect(topic.performance).not.toBeCloseTo(naiveAverage, 1);
  });

  it('counts studentsWithEvidence as the number of distinct students with any row for a topic', () => {
    const rows = [
      ...studentQuestionRows('a', 'att-a', DAY1, 10, 8),
      ...studentQuestionRows('b', 'att-b', DAY1, 10, 2),
    ];
    const result = calculateClassPerformanceIntelligence(rows);
    expect(result.subjects[0].topics[0].studentsWithEvidence).toBe(2);
  });

  it("does not treat a single student's evidence as strong class-wide evidence merely because the floor is met", () => {
    const rows = studentQuestionRows('a', 'att-a', DAY1, 20, 20); // one student, 100%, HIGH evidence by marks/questions
    const result = calculateClassPerformanceIntelligence(rows);
    const topic = result.subjects[0].topics[0];
    expect(topic.classification).toBe('STRONG'); // the pooled evidence floor is genuinely met
    expect(topic.studentsWithEvidence).toBe(1); // but the caller can see only 1 student contributed
  });
});

describe('calculateClassPerformanceIntelligence — classification boundaries (reused from student rules)', () => {
  function topicAtPercentage(pct: number) {
    const correct = Math.round((pct / 100) * 200);
    const rows = studentQuestionRows('a', 'att-a', DAY1, 200, correct);
    const result = calculateClassPerformanceIntelligence(rows);
    return result.subjects[0].topics[0];
  }

  it('49.5% (below 50) is WEAK', () => {
    expect(topicAtPercentage(49.5).classification).toBe('WEAK');
  });

  it('exactly 50% is DEVELOPING', () => {
    expect(topicAtPercentage(50).classification).toBe('DEVELOPING');
  });

  it('69.5% (below 70) is DEVELOPING', () => {
    expect(topicAtPercentage(69.5).classification).toBe('DEVELOPING');
  });

  it('exactly 70% is PROFICIENT', () => {
    expect(topicAtPercentage(70).classification).toBe('PROFICIENT');
  });

  it('84.5% (below 85) is PROFICIENT', () => {
    expect(topicAtPercentage(84.5).classification).toBe('PROFICIENT');
  });

  it('exactly 85% is STRONG', () => {
    expect(topicAtPercentage(85).classification).toBe('STRONG');
  });

  it('below the evidence floor is INSUFFICIENT_DATA, never a fabricated percentage', () => {
    const rows = studentQuestionRows('a', 'att-a', DAY1, 3, 0);
    const result = calculateClassPerformanceIntelligence(rows);
    const topic = result.subjects[0].topics[0];
    expect(topic.classification).toBe('INSUFFICIENT_DATA');
    expect(topic.performance).toBeNull();
  });
});

describe('calculateClassPerformanceIntelligence — Strong Areas', () => {
  it('includes only sufficiently evidenced STRONG topics, HIGH before MODERATE, then percentage desc, then name', () => {
    const rows = [
      ...studentQuestionRows('a', 'att-a', DAY1, 20, 20, {
        topicId: 'strong-high',
        topicName: 'Strong High',
        marks: 1,
      }),
      ...studentQuestionRows('b', 'att-b', DAY1, 5, 5, {
        topicId: 'strong-moderate',
        topicName: 'Strong Moderate',
        marks: 2,
      }),
      ...studentQuestionRows('c', 'att-c', DAY1, 10, 1, {
        topicId: 'weak',
        topicName: 'Weak',
        marks: 1,
      }),
    ];
    const result = calculateClassPerformanceIntelligence(rows);
    expect(result.strongAreas.map((s) => s.topicId)).toEqual([
      'strong-high',
      'strong-moderate',
    ]);
  });
});

describe('calculateClassPerformanceIntelligence — Focus Areas', () => {
  it('orders WEAK+HIGH, WEAK+MODERATE, DEVELOPING+HIGH, DEVELOPING+MODERATE, and excludes INSUFFICIENT_DATA', () => {
    const rows = [
      ...studentQuestionRows('a', 'att-a', DAY1, 20, 2, {
        topicId: 'weak-high',
        topicName: 'Weak High',
        marks: 1,
      }),
      ...studentQuestionRows('b', 'att-b', DAY1, 5, 1, {
        topicId: 'weak-moderate',
        topicName: 'Weak Moderate',
        marks: 2,
      }),
      ...studentQuestionRows('c', 'att-c', DAY1, 20, 11, {
        topicId: 'dev-high',
        topicName: 'Dev High',
        marks: 1,
      }),
      ...studentQuestionRows('d', 'att-d', DAY1, 5, 3, {
        topicId: 'dev-moderate',
        topicName: 'Dev Moderate',
        marks: 2,
      }),
      ...studentQuestionRows('e', 'att-e', DAY1, 3, 0, {
        topicId: 'insufficient',
        topicName: 'Insufficient',
        marks: 1,
      }),
    ];
    const result = calculateClassPerformanceIntelligence(rows);
    expect(result.focusAreas.map((f) => f.topicId)).toEqual([
      'weak-high',
      'weak-moderate',
      'dev-high',
      'dev-moderate',
    ]);
    expect(result.focusAreas.some((f) => f.topicId === 'insufficient')).toBe(
      false,
    );
  });
});

describe('calculateClassPerformanceIntelligence — Students Needing Attention', () => {
  function weakTopicRows(
    studentId: string,
    topicId: string,
    correctOutOf20: number,
  ) {
    return studentQuestionRows(
      studentId,
      `${studentId}-${topicId}`,
      DAY1,
      20,
      correctOutOf20,
      {
        topicId,
        topicName: topicId,
      },
    );
  }

  it('ranks a student with 2+ HIGH-evidence WEAK topics as HIGH tier', () => {
    const rows = [
      ...weakTopicRows('s1', 'algebra', 2), // 10% WEAK, 20 questions = HIGH evidence
      ...weakTopicRows('s1', 'fractions', 4), // 20% WEAK, HIGH evidence
    ];
    const result = calculateClassPerformanceIntelligence(rows);
    const s1 = result.studentsNeedingAttention.find(
      (s) => s.studentId === 's1',
    );
    expect(s1?.attentionTier).toBe('HIGH');
    expect(s1?.highEvidenceWeakTopicCount).toBe(2);
  });

  it('ranks a student with 1 HIGH-evidence WEAK topic plus another weak/developing topic as MEDIUM', () => {
    const rows = [
      ...weakTopicRows('s2', 'algebra', 2), // WEAK, HIGH evidence
      ...studentQuestionRows('s2', 's2-dev', DAY1, 20, 11, {
        topicId: 'geometry',
        topicName: 'Geometry',
      }), // DEVELOPING
    ];
    const result = calculateClassPerformanceIntelligence(rows);
    const s2 = result.studentsNeedingAttention.find(
      (s) => s.studentId === 's2',
    );
    expect(s2?.attentionTier).toBe('MEDIUM');
  });

  it('ranks a student with 3+ MODERATE-evidence weak/developing topics (no HIGH-evidence weak) as MEDIUM', () => {
    const rows = [
      ...studentQuestionRows('s3', 's3-a', DAY1, 5, 1, {
        topicId: 't1',
        topicName: 'T1',
        marks: 2,
      }), // WEAK, MODERATE
      ...studentQuestionRows('s3', 's3-b', DAY1, 5, 3, {
        topicId: 't2',
        topicName: 'T2',
        marks: 2,
      }), // DEVELOPING, MODERATE
      ...studentQuestionRows('s3', 's3-c', DAY1, 5, 3, {
        topicId: 't3',
        topicName: 'T3',
        marks: 2,
      }), // DEVELOPING, MODERATE
    ];
    const result = calculateClassPerformanceIntelligence(rows);
    const s3 = result.studentsNeedingAttention.find(
      (s) => s.studentId === 's3',
    );
    expect(s3?.attentionTier).toBe('MEDIUM');
  });

  it('does not include a student with only 1 weak topic and nothing else', () => {
    const rows = weakTopicRows('s4', 'algebra', 2);
    const result = calculateClassPerformanceIntelligence(rows);
    expect(
      result.studentsNeedingAttention.some((s) => s.studentId === 's4'),
    ).toBe(false);
  });

  it('never counts INSUFFICIENT_DATA topics as weaknesses', () => {
    const rows = studentQuestionRows('s5', 's5-a', DAY1, 2, 0, {
      topicId: 'sparse',
      topicName: 'Sparse',
    }); // below floor
    const result = calculateClassPerformanceIntelligence(rows);
    expect(
      result.studentsNeedingAttention.some((s) => s.studentId === 's5'),
    ).toBe(false);
  });

  it('orders HIGH tier before MEDIUM tier, and within a tier by highEvidenceWeakTopicCount then weakTopicCount descending', () => {
    const rows = [
      ...weakTopicRows('high-student', 'a1', 2),
      ...weakTopicRows('high-student', 'a2', 2),
      ...weakTopicRows('medium-student', 'b1', 2),
      ...studentQuestionRows('medium-student', 'b2', DAY1, 20, 11, {
        topicId: 'b2',
        topicName: 'B2',
      }),
    ];
    const result = calculateClassPerformanceIntelligence(rows);
    expect(result.studentsNeedingAttention.map((s) => s.studentId)).toEqual([
      'high-student',
      'medium-student',
    ]);
  });

  it("computes a student's own attention classification independently from the pooled class numbers", () => {
    // Class-wide this topic looks STRONG (student B carries it), but
    // student A individually is WEAK on it with sufficient personal evidence.
    const rows = [
      ...weakTopicRows('student-a', 'algebra', 2), // WEAK for student A alone
      ...weakTopicRows('student-a', 'fractions', 3), // WEAK for student A alone (2 total => HIGH tier)
      ...studentQuestionRows('student-b', 'b-att', DAY1, 20, 20, {
        topicId: 'algebra',
        topicName: 'Algebra',
      }), // STRONG for student B
    ];
    const result = calculateClassPerformanceIntelligence(rows);
    const studentA = result.studentsNeedingAttention.find(
      (s) => s.studentId === 'student-a',
    );
    expect(studentA?.attentionTier).toBe('HIGH');
    // class-level algebra topic is pooled across both students, not equal to student A's personal result
    const algebraTopic = result.subjects[0].topics.find(
      (t) => t.topicId === 'algebra',
    );
    expect(algebraTopic?.studentsWithEvidence).toBe(2);
  });
});

describe('calculateClassPerformanceIntelligence — empty class', () => {
  it('returns safe empty data with no evidence', () => {
    const result = calculateClassPerformanceIntelligence([]);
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
    expect(result.studentsNeedingAttention).toEqual([]);
  });
});

describe('calculateClassPerformanceIntelligence — trend', () => {
  it('computes class-level trend from pooled chronological attempts across all students', () => {
    const rows = [
      ...studentQuestionRows('a', 'att-a1', DAY1, 10, 3, {
        topicId: 't',
        topicName: 'T',
      }),
      ...studentQuestionRows('b', 'att-b1', DAY1, 10, 3, {
        topicId: 't',
        topicName: 'T',
      }),
      ...studentQuestionRows('a', 'att-a2', DAY2, 10, 8, {
        topicId: 't',
        topicName: 'T',
      }),
      ...studentQuestionRows('b', 'att-b2', DAY2, 10, 8, {
        topicId: 't',
        topicName: 'T',
      }),
    ];
    const result = calculateClassPerformanceIntelligence(rows);
    expect(result.subjects[0].topics[0].trend).toBe('IMPROVING');
  });
});

describe('buildClassTimestampedTopicEvidenceRows', () => {
  function attempt(
    overrides: Partial<RawAttemptForClassPerformanceIntelligence> = {},
  ): RawAttemptForClassPerformanceIntelligence {
    return {
      id: 'attempt-1',
      studentId: 'student-1',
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
    expect(buildClassTimestampedTopicEvidenceRows(attempts)).toEqual([]);
  });

  it('flattens a classified, answered question into one row with student/subject/topic metadata', () => {
    const rows = buildClassTimestampedTopicEvidenceRows([attempt()]);
    expect(rows).toEqual([
      {
        attemptId: 'attempt-1',
        studentId: 'student-1',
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
