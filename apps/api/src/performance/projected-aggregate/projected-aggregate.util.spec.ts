import {
  calculateProjectedAggregate,
  poolSubjectQuizEvidence,
  type ProjectedAggregateInput,
  type ProjectedSubjectInput,
} from './projected-aggregate.util';

const ANCHOR_MOCK = {
  mockId: 'mock-2',
  mockNumber: 2,
  name: 'Mock 2',
  date: null,
};

function coreSubject(
  subjectId: string,
  mockHistory: Array<{ mockNumber: number; grade: number }>,
  quizEvidence: ProjectedSubjectInput['quizEvidence'] = null,
): ProjectedSubjectInput {
  return {
    subjectId,
    subjectName: subjectId,
    category: 'CORE',
    mockHistory,
    quizEvidence,
  };
}

function eligibleSubject(
  subjectId: string,
  mockHistory: Array<{ mockNumber: number; grade: number }>,
  quizEvidence: ProjectedSubjectInput['quizEvidence'] = null,
): ProjectedSubjectInput {
  return {
    subjectId,
    subjectName: subjectId,
    category: 'ELIGIBLE',
    mockHistory,
    quizEvidence,
  };
}

function stableInput(
  overrides: Partial<ProjectedAggregateInput> = {},
): ProjectedAggregateInput {
  return {
    studentId: 'student-1',
    classId: 'class-1',
    anchorMock: ANCHOR_MOCK,
    subjects: [
      coreSubject('english', [{ mockNumber: 2, grade: 3 }]),
      coreSubject('math', [{ mockNumber: 2, grade: 3 }]),
      coreSubject('science', [{ mockNumber: 2, grade: 3 }]),
      coreSubject('social', [{ mockNumber: 2, grade: 3 }]),
      eligibleSubject('french', [{ mockNumber: 2, grade: 4 }]),
      eligibleSubject('rme', [{ mockNumber: 2, grade: 5 }]),
      eligibleSubject('ict', [{ mockNumber: 2, grade: 6 }]),
    ],
    ...overrides,
  };
}

describe('calculateProjectedAggregate — aggregate structure', () => {
  it('throws when CORE subject count is not exactly 4', () => {
    const input = stableInput();
    const withoutOneCore = {
      ...input,
      subjects: input.subjects.filter((s) => s.subjectId !== 'social'),
    };
    expect(() => calculateProjectedAggregate(withoutOneCore)).toThrow(
      /exactly 4 CORE/,
    );
  });

  it('throws when ELIGIBLE subject count is below 2', () => {
    const input = stableInput({
      subjects: [
        coreSubject('english', [{ mockNumber: 2, grade: 3 }]),
        coreSubject('math', [{ mockNumber: 2, grade: 3 }]),
        coreSubject('science', [{ mockNumber: 2, grade: 3 }]),
        coreSubject('social', [{ mockNumber: 2, grade: 3 }]),
        eligibleSubject('french', [{ mockNumber: 2, grade: 4 }]),
      ],
    });
    expect(() => calculateProjectedAggregate(input)).toThrow(
      /at least 2 ELIGIBLE/,
    );
  });

  it('selects only the two numerically best (smallest) ELIGIBLE grades', () => {
    const result = calculateProjectedAggregate(stableInput());
    const selectedEligible = result.subjects
      .filter((s) => s.category === 'ELIGIBLE' && s.selectedForAggregate)
      .map((s) => s.subjectId)
      .sort();
    expect(selectedEligible).toEqual(['french', 'rme']); // grades 4 and 5, better than ict's 6
    expect(
      result.subjects.find((s) => s.subjectId === 'ict')?.selectedForAggregate,
    ).toBe(false);
  });

  it('always selects all 4 CORE subjects', () => {
    const result = calculateProjectedAggregate(stableInput());
    const core = result.subjects.filter((s) => s.category === 'CORE');
    expect(core).toHaveLength(4);
    expect(core.every((s) => s.selectedForAggregate)).toBe(true);
  });

  it('produces integer aggregate bounds within [6, 54]', () => {
    const result = calculateProjectedAggregate(stableInput());
    expect(Number.isInteger(result.projectedAggregate.lowerBound)).toBe(true);
    expect(Number.isInteger(result.projectedAggregate.upperBound)).toBe(true);
    expect(result.projectedAggregate.lowerBound).toBeGreaterThanOrEqual(6);
    expect(result.projectedAggregate.upperBound).toBeLessThanOrEqual(54);
  });

  it('never lets lowerBound exceed upperBound', () => {
    const result = calculateProjectedAggregate(stableInput());
    expect(result.projectedAggregate.lowerBound).toBeLessThanOrEqual(
      result.projectedAggregate.upperBound,
    );
  });
});

describe('calculateProjectedAggregate — grade direction (lower is better)', () => {
  it('treats a numerically smaller latest grade as IMPROVING', () => {
    const input = stableInput({
      subjects: stableInput().subjects.map((s) =>
        s.subjectId === 'math'
          ? {
              ...s,
              mockHistory: [
                { mockNumber: 1, grade: 5 },
                { mockNumber: 2, grade: 4 },
              ],
            }
          : s,
      ),
    });
    const result = calculateProjectedAggregate(input);
    const math = result.subjects.find((s) => s.subjectId === 'math')!;
    expect(math.trend).toBe('IMPROVING');
    expect(math.projectedGrade).toBe(4); // (5 + 4*2) / 3 = 4.33
    expect(math.gradeRange).toEqual({ lowerBound: 4, upperBound: 5 });
  });

  it('treats a numerically larger latest grade as DECLINING', () => {
    const input = stableInput({
      subjects: stableInput().subjects.map((s) =>
        s.subjectId === 'math'
          ? {
              ...s,
              mockHistory: [
                { mockNumber: 1, grade: 3 },
                { mockNumber: 2, grade: 4 },
              ],
            }
          : s,
      ),
    });
    const result = calculateProjectedAggregate(input);
    const math = result.subjects.find((s) => s.subjectId === 'math')!;
    expect(math.trend).toBe('DECLINING');
    expect(math.projectedGrade).toBe(4); // (3 + 4*2) / 3 = 3.67
    expect(math.gradeRange).toEqual({ lowerBound: 3, upperBound: 4 });
  });

  it('reports STABLE when consecutive Mock grades are identical', () => {
    const input = stableInput({
      subjects: stableInput().subjects.map((s) =>
        s.subjectId === 'math'
          ? {
              ...s,
              mockHistory: [
                { mockNumber: 1, grade: 4 },
                { mockNumber: 2, grade: 4 },
              ],
            }
          : s,
      ),
    });
    const result = calculateProjectedAggregate(input);
    const math = result.subjects.find((s) => s.subjectId === 'math')!;
    expect(math.trend).toBe('STABLE');
    expect(math.projectedGrade).toBe(4);
  });

  it('reports INSUFFICIENT_DATA trend with only one completed-Mock data point', () => {
    const result = calculateProjectedAggregate(stableInput());
    const math = result.subjects.find((s) => s.subjectId === 'math')!;
    expect(math.trend).toBe('INSUFFICIENT_DATA');
    expect(math.projectedGrade).toBe(math.latestMockGrade);
  });
});

/**
 * Builds an input where every subject has the same grade in each Mock, so
 * Mock n's aggregate is 6 * grades[n-1] (4 CORE + 2 ELIGIBLE all equal).
 * An extra, worse ELIGIBLE subject checks it is never counted.
 */
function uniformInput(grades: number[]): ProjectedAggregateInput {
  const history = (offset = 0) =>
    grades.map((grade, i) => ({
      mockNumber: i + 1,
      grade: Math.min(9, grade + offset),
    }));
  return {
    studentId: 'student-1',
    classId: 'class-1',
    anchorMock: {
      mockId: `mock-${grades.length}`,
      mockNumber: grades.length,
      name: `Mock ${grades.length}`,
      date: null,
    },
    subjects: [
      coreSubject('english', history()),
      coreSubject('math', history()),
      coreSubject('science', history()),
      coreSubject('social', history()),
      eligibleSubject('french', history()),
      eligibleSubject('rme', history()),
      eligibleSubject('ict', history(2)),
    ],
  };
}

describe('calculateProjectedAggregate — one Mock', () => {
  it('projects exactly the Mock aggregate, with no range', () => {
    const result = calculateProjectedAggregate(uniformInput([4]));
    expect(result.projectedAggregate).toEqual({
      lowerBound: 24,
      upperBound: 24,
      mostLikely: 24,
    });
    expect(result.mocksUsed).toBe(1);
  });

  it('gives each subject its Mock grade with no range', () => {
    const result = calculateProjectedAggregate(uniformInput([4]));
    const math = result.subjects.find((s) => s.subjectId === 'math')!;
    expect(math.projectedGrade).toBe(4);
    expect(math.gradeRange).toEqual({ lowerBound: 4, upperBound: 4 });
  });

  it('reports LOW confidence', () => {
    expect(calculateProjectedAggregate(uniformInput([4])).confidence).toBe(
      'LOW',
    );
  });
});

describe('calculateProjectedAggregate — several Mocks', () => {
  it('keeps a steady student at a single value', () => {
    const result = calculateProjectedAggregate(uniformInput([1, 1]));
    expect(result.projectedAggregate).toEqual({
      lowerBound: 6,
      upperBound: 6,
      mostLikely: 6,
    });
  });

  it('ranges from best to worst Mock and weights the latest most (24 then 18)', () => {
    // Mock 1 = 24, Mock 2 = 18 -> range 18-24, most likely (24*1 + 18*2) / 3 = 20.
    const result = calculateProjectedAggregate(uniformInput([4, 3]));
    expect(result.projectedAggregate).toEqual({
      lowerBound: 18,
      upperBound: 24,
      mostLikely: 20,
    });
    expect(result.mocksUsed).toBe(2);
    expect(result.confidence).toBe('MODERATE');
  });

  it('uses only the last three Mocks', () => {
    // Aggregates 54, 30, 24, 18: the 54 from Mock 1 drops out.
    const result = calculateProjectedAggregate(uniformInput([9, 5, 4, 3]));
    expect(result.mocksUsed).toBe(3);
    expect(result.projectedAggregate.upperBound).toBe(30);
    expect(result.projectedAggregate.lowerBound).toBe(18);
    // (30*1 + 24*2 + 18*3) / 6 = 22
    expect(result.projectedAggregate.mostLikely).toBe(22);
  });

  it('reports HIGH confidence for three consistent Mocks and MODERATE for a wide spread', () => {
    expect(
      calculateProjectedAggregate(uniformInput([4, 4, 3])).confidence,
    ).toBe('HIGH');
    expect(
      calculateProjectedAggregate(uniformInput([6, 4, 3])).confidence,
    ).toBe('MODERATE');
  });

  it('keeps mostLikely within the range', () => {
    for (const grades of [
      [9, 1],
      [1, 9],
      [2, 7, 3],
      [5, 5, 9],
    ]) {
      const { lowerBound, upperBound, mostLikely } =
        calculateProjectedAggregate(uniformInput(grades)).projectedAggregate;
      expect(mostLikely).toBeGreaterThanOrEqual(lowerBound);
      expect(mostLikely).toBeLessThanOrEqual(upperBound);
    }
  });

  it('projects each subject from its own recent grades', () => {
    const result = calculateProjectedAggregate(uniformInput([4, 3]));
    const math = result.subjects.find((s) => s.subjectId === 'math')!;
    expect(math.gradeRange).toEqual({ lowerBound: 3, upperBound: 4 });
    expect(math.projectedGrade).toBe(3); // (4 + 3*2) / 3 = 3.33
  });

  it('counts only the best two ELIGIBLE grades in each Mock', () => {
    // ict is always 2 grades worse; it must never enter the aggregate.
    const result = calculateProjectedAggregate(uniformInput([2, 2]));
    expect(result.projectedAggregate.lowerBound).toBe(12);
  });

  it('skips a Mock in which the student lacks a full set of subjects', () => {
    const input = uniformInput([4, 3]);
    // Remove math from Mock 1: only Mock 2 (aggregate 18) is usable.
    const subjects = input.subjects.map((s) =>
      s.subjectId === 'math'
        ? { ...s, mockHistory: s.mockHistory.filter((h) => h.mockNumber !== 1) }
        : s,
    );
    const result = calculateProjectedAggregate({ ...input, subjects });
    expect(result.projectedAggregate).toEqual({
      lowerBound: 18,
      upperBound: 18,
      mostLikely: 18,
    });
  });
});

describe('calculateProjectedAggregate — quiz evidence', () => {
  it('does not let quiz evidence move the projection', () => {
    const strong = {
      percentage: 95,
      questionsAnswered: 40,
      marksAvailable: 80,
    };
    const plain = calculateProjectedAggregate(uniformInput([4, 3]));
    const input = uniformInput([4, 3]);
    const withEvidence = calculateProjectedAggregate({
      ...input,
      subjects: input.subjects.map((s) => ({ ...s, quizEvidence: strong })),
    });
    expect(withEvidence.projectedAggregate).toEqual(plain.projectedAggregate);
    expect(
      withEvidence.subjects.every((s) => s.evidenceStrength === 'HIGH'),
    ).toBe(true);
  });

  it('does not fabricate a fake 0 percentage when a subject has no quiz evidence', () => {
    const result = calculateProjectedAggregate(uniformInput([4]));
    expect(
      result.subjects.every((s) => s.evidenceStrength === 'INSUFFICIENT_DATA'),
    ).toBe(true);
  });
});

describe('poolSubjectQuizEvidence', () => {
  it('returns null percentage when the evidence floor is not met (never a fabricated 0)', () => {
    const evidence = poolSubjectQuizEvidence([
      { marks: 1, isCorrect: true },
      { marks: 1, isCorrect: false },
    ]);
    expect(evidence.percentage).toBeNull();
  });

  it('computes a mark-weighted percentage once the evidence floor is met', () => {
    const rows = Array.from({ length: 10 }, (_, i) => ({
      marks: 2,
      isCorrect: i < 6,
    }));
    const evidence = poolSubjectQuizEvidence(rows);
    expect(evidence.questionsAnswered).toBe(10);
    expect(evidence.marksAvailable).toBe(20);
    expect(evidence.percentage).toBe(60); // 12/20
  });

  it('returns zero counts and null percentage for no rows', () => {
    const evidence = poolSubjectQuizEvidence([]);
    expect(evidence).toEqual({
      percentage: null,
      questionsAnswered: 0,
      marksAvailable: 0,
    });
  });
});
