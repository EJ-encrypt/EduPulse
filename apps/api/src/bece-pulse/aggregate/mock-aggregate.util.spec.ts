import {
  calculateMockAggregate,
  type MockAggregateInput,
  type MockAggregateSubjectInput,
} from './mock-aggregate.util';

function core(
  grade: number,
  subjectId: string = `core-${grade}-${Math.random()}`,
): MockAggregateSubjectInput {
  return { subjectId, subjectName: subjectId, category: 'CORE', grade };
}

function eligible(grade: number, subjectId: string): MockAggregateSubjectInput {
  return { subjectId, subjectName: subjectId, category: 'ELIGIBLE', grade };
}

function baseInput(subjects: MockAggregateSubjectInput[]): MockAggregateInput {
  return {
    mockId: 'mock-1',
    classId: 'class-1',
    studentId: 'student-1',
    subjects,
  };
}

describe('calculateMockAggregate — valid calculations', () => {
  it('exactly 4 Core + 2 Eligible: sums all core and both eligible', () => {
    const input = baseInput([
      core(2, 'english'),
      core(3, 'math'),
      core(2, 'science'),
      core(1, 'social'),
      eligible(4, 'french'),
      eligible(6, 'rme'),
    ]);

    const result = calculateMockAggregate(input);

    expect(result.aggregate).toBe(2 + 3 + 2 + 1 + 4 + 6);
  });

  it('more than 2 Eligible: selects the best 2 (smallest grades)', () => {
    const input = baseInput([
      core(2, 'english'),
      core(3, 'math'),
      core(2, 'science'),
      core(1, 'social'),
      eligible(4, 'french'),
      eligible(6, 'rme'),
      eligible(3, 'computing'),
      eligible(5, 'ghanaian'),
    ]);

    const result = calculateMockAggregate(input);

    // best two eligible = 3 (computing) + 4 (french)
    expect(result.aggregate).toBe(2 + 3 + 2 + 1 + 3 + 4);
  });

  it('the worked example from the task: core [2,3,2,1] + eligible [4,6,3,5] -> 15', () => {
    const input = baseInput([
      core(2, 'english'),
      core(3, 'math'),
      core(2, 'science'),
      core(1, 'social'),
      eligible(4, 'french'),
      eligible(6, 'rme'),
      eligible(3, 'computing'),
      eligible(5, 'ghanaian'),
    ]);

    expect(calculateMockAggregate(input).aggregate).toBe(15);
  });

  it('core grades are summed directly, in the order provided', () => {
    const input = baseInput([
      core(1, 'a'),
      core(2, 'b'),
      core(3, 'c'),
      core(4, 'd'),
      eligible(1, 'e'),
      eligible(2, 'f'),
    ]);

    const result = calculateMockAggregate(input);

    expect(result.core.map((c) => c.grade)).toEqual([1, 2, 3, 4]);
    expect(result.aggregate).toBe(1 + 2 + 3 + 4 + 1 + 2);
  });

  it('eligible grades are correctly sorted ascending for selection', () => {
    const input = baseInput([
      core(1, 'a'),
      core(1, 'b'),
      core(1, 'c'),
      core(1, 'd'),
      eligible(9, 'z'),
      eligible(1, 'x'),
      eligible(5, 'y'),
    ]);

    const result = calculateMockAggregate(input);

    // best two = 1 (x) + 5 (y)
    expect(result.aggregate).toBe(4 + 1 + 5);
    expect(result.eligible.find((e) => e.subjectId === 'x')?.selected).toBe(
      true,
    );
    expect(result.eligible.find((e) => e.subjectId === 'y')?.selected).toBe(
      true,
    );
    expect(result.eligible.find((e) => e.subjectId === 'z')?.selected).toBe(
      false,
    );
  });

  it('exactly 2 Eligible: both are used', () => {
    const input = baseInput([
      core(1, 'a'),
      core(1, 'b'),
      core(1, 'c'),
      core(1, 'd'),
      eligible(7, 'x'),
      eligible(8, 'y'),
    ]);

    const result = calculateMockAggregate(input);

    expect(result.aggregate).toBe(4 + 7 + 8);
    expect(result.eligible.every((e) => e.selected)).toBe(true);
  });

  it('3 Eligible: best 2 of 3 selected', () => {
    const input = baseInput([
      core(1, 'a'),
      core(1, 'b'),
      core(1, 'c'),
      core(1, 'd'),
      eligible(9, 'x'),
      eligible(2, 'y'),
      eligible(4, 'z'),
    ]);

    const result = calculateMockAggregate(input);

    expect(result.aggregate).toBe(4 + 2 + 4);
  });

  it('many Eligible subjects: still only the best 2 count', () => {
    const input = baseInput([
      core(1, 'a'),
      core(1, 'b'),
      core(1, 'c'),
      core(1, 'd'),
      eligible(9, 'v'),
      eligible(8, 'w'),
      eligible(7, 'x'),
      eligible(2, 'y'),
      eligible(1, 'z'),
    ]);

    const result = calculateMockAggregate(input);

    expect(result.aggregate).toBe(4 + 1 + 2);
  });

  it('all Grade 1 -> aggregate 6 (the best possible aggregate)', () => {
    const input = baseInput([
      core(1, 'a'),
      core(1, 'b'),
      core(1, 'c'),
      core(1, 'd'),
      eligible(1, 'x'),
      eligible(1, 'y'),
    ]);

    expect(calculateMockAggregate(input).aggregate).toBe(6);
  });

  it('all Grade 9 -> aggregate 54 (the worst possible aggregate)', () => {
    const input = baseInput([
      core(9, 'a'),
      core(9, 'b'),
      core(9, 'c'),
      core(9, 'd'),
      eligible(9, 'x'),
      eligible(9, 'y'),
    ]);

    expect(calculateMockAggregate(input).aggregate).toBe(54);
  });
});

describe('calculateMockAggregate — tie handling', () => {
  it('a three-way tie for the second-best eligible slot does not affect the numeric aggregate', () => {
    const input = baseInput([
      core(1, 'a'),
      core(1, 'b'),
      core(1, 'c'),
      core(1, 'd'),
      eligible(3, 'french'),
      eligible(3, 'rme'),
      eligible(3, 'computing'),
      eligible(5, 'ghanaian'),
    ]);

    const result = calculateMockAggregate(input);

    expect(result.aggregate).toBe(4 + 3 + 3);
  });

  it('breaks a tie deterministically by ascending subjectId, for display purposes only', () => {
    const input = baseInput([
      core(1, 'a'),
      core(1, 'b'),
      core(1, 'c'),
      core(1, 'd'),
      eligible(3, 'zzz'),
      eligible(3, 'aaa'),
      eligible(3, 'mmm'),
    ]);

    const result = calculateMockAggregate(input);

    expect(result.eligible.find((e) => e.subjectId === 'aaa')?.selected).toBe(
      true,
    );
    expect(result.eligible.find((e) => e.subjectId === 'mmm')?.selected).toBe(
      true,
    );
    expect(result.eligible.find((e) => e.subjectId === 'zzz')?.selected).toBe(
      false,
    );
  });
});

describe('calculateMockAggregate — invalid configuration', () => {
  it('rejects 3 Core subjects', () => {
    const input = baseInput([
      core(1, 'a'),
      core(1, 'b'),
      core(1, 'c'),
      eligible(1, 'x'),
      eligible(1, 'y'),
    ]);

    expect(() => calculateMockAggregate(input)).toThrow(
      /exactly 4 CORE subjects/,
    );
  });

  it('rejects 5 Core subjects', () => {
    const input = baseInput([
      core(1, 'a'),
      core(1, 'b'),
      core(1, 'c'),
      core(1, 'd'),
      core(1, 'e'),
      eligible(1, 'x'),
      eligible(1, 'y'),
    ]);

    expect(() => calculateMockAggregate(input)).toThrow(
      /exactly 4 CORE subjects/,
    );
  });

  it('rejects 1 Eligible subject', () => {
    const input = baseInput([
      core(1, 'a'),
      core(1, 'b'),
      core(1, 'c'),
      core(1, 'd'),
      eligible(1, 'x'),
    ]);

    expect(() => calculateMockAggregate(input)).toThrow(
      /at least 2 ELIGIBLE subjects/,
    );
  });

  it('rejects 0 Eligible subjects', () => {
    const input = baseInput([
      core(1, 'a'),
      core(1, 'b'),
      core(1, 'c'),
      core(1, 'd'),
    ]);

    expect(() => calculateMockAggregate(input)).toThrow(
      /at least 2 ELIGIBLE subjects/,
    );
  });
});

describe('calculateMockAggregate — invalid grades', () => {
  it('rejects grade 0', () => {
    const input = baseInput([
      core(0, 'a'),
      core(1, 'b'),
      core(1, 'c'),
      core(1, 'd'),
      eligible(1, 'x'),
      eligible(1, 'y'),
    ]);
    expect(() => calculateMockAggregate(input)).toThrow(/Invalid grade 0/);
  });

  it('rejects grade 10', () => {
    const input = baseInput([
      core(10, 'a'),
      core(1, 'b'),
      core(1, 'c'),
      core(1, 'd'),
      eligible(1, 'x'),
      eligible(1, 'y'),
    ]);
    expect(() => calculateMockAggregate(input)).toThrow(/Invalid grade 10/);
  });

  it('rejects a negative grade', () => {
    const input = baseInput([
      core(-1, 'a'),
      core(1, 'b'),
      core(1, 'c'),
      core(1, 'd'),
      eligible(1, 'x'),
      eligible(1, 'y'),
    ]);
    expect(() => calculateMockAggregate(input)).toThrow(/Invalid grade -1/);
  });

  it('rejects a decimal/non-integer grade', () => {
    const input = baseInput([
      core(2.5, 'a'),
      core(1, 'b'),
      core(1, 'c'),
      core(1, 'd'),
      eligible(1, 'x'),
      eligible(1, 'y'),
    ]);
    expect(() => calculateMockAggregate(input)).toThrow(/Invalid grade 2.5/);
  });

  it('rejects an invalid eligible grade too, not just core', () => {
    const input = baseInput([
      core(1, 'a'),
      core(1, 'b'),
      core(1, 'c'),
      core(1, 'd'),
      eligible(0, 'x'),
      eligible(1, 'y'),
    ]);
    expect(() => calculateMockAggregate(input)).toThrow(/Invalid grade 0/);
  });
});

describe('calculateMockAggregate — input immutability', () => {
  it('does not mutate the caller-provided subjects array or its order while sorting', () => {
    const subjects: MockAggregateSubjectInput[] = [
      core(1, 'a'),
      core(1, 'b'),
      core(1, 'c'),
      core(1, 'd'),
      eligible(9, 'z'),
      eligible(1, 'x'),
      eligible(5, 'y'),
    ];

    const snapshotBeforeCall = [...subjects];

    calculateMockAggregate(baseInput(subjects));

    expect(subjects).toEqual(snapshotBeforeCall);
    expect(subjects.map((s) => s.subjectId)).toEqual([
      'a',
      'b',
      'c',
      'd',
      'z',
      'x',
      'y',
    ]);
  });
});

describe('calculateMockAggregate — Mock isolation', () => {
  it('two separate inputs for different Mocks never mix grades', () => {
    const mock1Input: MockAggregateInput = {
      mockId: 'mock-1',
      classId: 'class-1',
      studentId: 'student-1',
      subjects: [
        core(2, 'a'),
        core(2, 'b'),
        core(2, 'c'),
        core(2, 'd'),
        eligible(2, 'x'),
        eligible(2, 'y'),
      ],
    };

    const mock2Input: MockAggregateInput = {
      mockId: 'mock-2',
      classId: 'class-1',
      studentId: 'student-1',
      subjects: [
        core(5, 'a'),
        core(5, 'b'),
        core(5, 'c'),
        core(5, 'd'),
        eligible(5, 'x'),
        eligible(5, 'y'),
      ],
    };

    const result1 = calculateMockAggregate(mock1Input);
    const result2 = calculateMockAggregate(mock2Input);

    expect(result1.aggregate).toBe(12);
    expect(result1.mockId).toBe('mock-1');

    expect(result2.aggregate).toBe(30);
    expect(result2.mockId).toBe('mock-2');
  });
});
