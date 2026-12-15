import {
  calculateProjectedAggregate,
  poolSubjectQuizEvidence,
  type ProjectedAggregateInput,
  type ProjectedSubjectInput,
} from './projected-aggregate.util';

const ANCHOR_MOCK = { mockId: 'mock-2', mockNumber: 2, name: 'Mock 2', date: null };

function coreSubject(
  subjectId: string,
  mockHistory: Array<{ mockNumber: number; grade: number }>,
  quizEvidence: ProjectedSubjectInput['quizEvidence'] = null,
): ProjectedSubjectInput {
  return { subjectId, subjectName: subjectId, category: 'CORE', mockHistory, quizEvidence };
}

function eligibleSubject(
  subjectId: string,
  mockHistory: Array<{ mockNumber: number; grade: number }>,
  quizEvidence: ProjectedSubjectInput['quizEvidence'] = null,
): ProjectedSubjectInput {
  return { subjectId, subjectName: subjectId, category: 'ELIGIBLE', mockHistory, quizEvidence };
}

function stableInput(overrides: Partial<ProjectedAggregateInput> = {}): ProjectedAggregateInput {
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
    const withoutOneCore = { ...input, subjects: input.subjects.filter((s) => s.subjectId !== 'social') };
    expect(() => calculateProjectedAggregate(withoutOneCore)).toThrow(/exactly 4 CORE/);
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
    expect(() => calculateProjectedAggregate(input)).toThrow(/at least 2 ELIGIBLE/);
  });

  it('selects only the two numerically best (smallest) ELIGIBLE grades', () => {
    const result = calculateProjectedAggregate(stableInput());
    const selectedEligible = result.subjects
      .filter((s) => s.category === 'ELIGIBLE' && s.selectedForAggregate)
      .map((s) => s.subjectId)
      .sort();
    expect(selectedEligible).toEqual(['french', 'rme']); // grades 4 and 5, better than ict's 6
    expect(result.subjects.find((s) => s.subjectId === 'ict')?.selectedForAggregate).toBe(false);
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
    expect(result.projectedAggregate.lowerBound).toBeLessThanOrEqual(result.projectedAggregate.upperBound);
  });

});

describe('calculateProjectedAggregate — grade direction (lower is better)', () => {

  it('treats a numerically smaller latest grade as IMPROVING', () => {
    const input = stableInput({
      subjects: stableInput().subjects.map((s) =>
        s.subjectId === 'math' ? { ...s, mockHistory: [{ mockNumber: 1, grade: 5 }, { mockNumber: 2, grade: 4 }] } : s,
      ),
    });
    const result = calculateProjectedAggregate(input);
    const math = result.subjects.find((s) => s.subjectId === 'math')!;
    expect(math.trend).toBe('IMPROVING');
    expect(math.projectedGrade).toBe(3); // nudged one grade better than latest (4)
  });

  it('treats a numerically larger latest grade as DECLINING', () => {
    const input = stableInput({
      subjects: stableInput().subjects.map((s) =>
        s.subjectId === 'math' ? { ...s, mockHistory: [{ mockNumber: 1, grade: 3 }, { mockNumber: 2, grade: 4 }] } : s,
      ),
    });
    const result = calculateProjectedAggregate(input);
    const math = result.subjects.find((s) => s.subjectId === 'math')!;
    expect(math.trend).toBe('DECLINING');
    expect(math.projectedGrade).toBe(5); // nudged one grade worse than latest (4)
  });

  it('reports STABLE when consecutive Mock grades are identical', () => {
    const input = stableInput({
      subjects: stableInput().subjects.map((s) =>
        s.subjectId === 'math' ? { ...s, mockHistory: [{ mockNumber: 1, grade: 4 }, { mockNumber: 2, grade: 4 }] } : s,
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

describe('calculateProjectedAggregate — conservatism (quiz evidence cannot move the point estimate)', () => {

  it('does not let strong quiz evidence alone shift the projected grade away from the latest Mock grade', () => {
    const strongQuiz = { percentage: 95, questionsAnswered: 40, marksAvailable: 80 };
    const input = stableInput({
      subjects: stableInput().subjects.map((s) =>
        s.subjectId === 'social' ? { ...s, mockHistory: [{ mockNumber: 2, grade: 8 }], quizEvidence: strongQuiz } : s,
      ),
    });
    const result = calculateProjectedAggregate(input);
    const social = result.subjects.find((s) => s.subjectId === 'social')!;
    expect(social.projectedGrade).toBe(8); // unchanged — single Mock data point, no trend
  });

  it('does not let weak quiz evidence alone shift the projected grade away from the latest Mock grade', () => {
    const weakQuiz = { percentage: 10, questionsAnswered: 40, marksAvailable: 80 };
    const input = stableInput({
      subjects: stableInput().subjects.map((s) =>
        s.subjectId === 'social' ? { ...s, mockHistory: [{ mockNumber: 2, grade: 2 }], quizEvidence: weakQuiz } : s,
      ),
    });
    const result = calculateProjectedAggregate(input);
    const social = result.subjects.find((s) => s.subjectId === 'social')!;
    expect(social.projectedGrade).toBe(2); // unchanged
  });

  it('never nudges a subject by more than one grade even across a large multi-Mock swing', () => {
    const input = stableInput({
      subjects: stableInput().subjects.map((s) =>
        s.subjectId === 'math' ? { ...s, mockHistory: [{ mockNumber: 1, grade: 8 }, { mockNumber: 2, grade: 2 }] } : s,
      ),
    });
    const result = calculateProjectedAggregate(input);
    const math = result.subjects.find((s) => s.subjectId === 'math')!;
    expect(math.projectedGrade).toBe(1); // latest (2) nudged one grade better, clamped at 1
  });

});

describe('calculateProjectedAggregate — subject grade range', () => {

  it('widens the range when quiz evidence is insufficient', () => {
    const result = calculateProjectedAggregate(stableInput());
    const math = result.subjects.find((s) => s.subjectId === 'math')!;
    expect(math.evidenceStrength).toBe('INSUFFICIENT_DATA');
    expect(math.gradeRange).toEqual({ lowerBound: 1, upperBound: 5 }); // projected 3, +/-2
  });

  it('narrows the range once quiz evidence meets the floor', () => {
    const moderateQuiz = { percentage: 60, questionsAnswered: 10, marksAvailable: 20 };
    const input = stableInput({
      subjects: stableInput().subjects.map((s) =>
        s.subjectId === 'math' ? { ...s, quizEvidence: moderateQuiz } : s,
      ),
    });
    const result = calculateProjectedAggregate(input);
    const math = result.subjects.find((s) => s.subjectId === 'math')!;
    expect(math.evidenceStrength).toBe('MODERATE');
    expect(math.gradeRange).toEqual({ lowerBound: 2, upperBound: 4 }); // projected 3, +/-1
  });

  it('clamps subject grade range bounds to [1, 9]', () => {
    const input = stableInput({
      subjects: stableInput().subjects.map((s) =>
        s.subjectId === 'math' ? { ...s, mockHistory: [{ mockNumber: 2, grade: 1 }] } : s,
      ),
    });
    const result = calculateProjectedAggregate(input);
    const math = result.subjects.find((s) => s.subjectId === 'math')!;
    expect(math.gradeRange.lowerBound).toBe(1);
  });

});

describe('calculateProjectedAggregate — confidence', () => {

  it('reports LOW confidence with only Mock 1 evidence and no quiz evidence', () => {
    const result = calculateProjectedAggregate(stableInput());
    expect(result.confidence).toBe('LOW');
    expect(result.explanation).toMatch(/anchored by your latest Mock/);
  });

  it('reports MODERATE confidence with some, but not broad/deep, quiz evidence', () => {
    const moderateQuiz = { percentage: 60, questionsAnswered: 10, marksAvailable: 20 };
    const input = stableInput({
      subjects: stableInput().subjects.map((s) =>
        ['english', 'math', 'science', 'social'].includes(s.subjectId)
          ? { ...s, quizEvidence: moderateQuiz }
          : s,
      ),
    });
    const result = calculateProjectedAggregate(input);
    expect(result.confidence).toBe('MODERATE');
    expect(result.explanation).toMatch(/Mock performance and recent quiz\/topic performance/);
  });

  it('reports HIGH confidence only with multi-Mock trend AND broad, strong quiz evidence', () => {
    const strongQuiz = { percentage: 90, questionsAnswered: 40, marksAvailable: 80 };
    const input = stableInput({
      subjects: stableInput().subjects.map((s) => ({
        ...s,
        mockHistory: [{ mockNumber: 1, grade: s.mockHistory[0].grade + 1 }, s.mockHistory[0]],
        quizEvidence: strongQuiz,
      })),
    });
    const result = calculateProjectedAggregate(input);
    expect(result.confidence).toBe('HIGH');
    expect(result.explanation).toMatch(/strong Mock performance/);
  });

  it('does not reach HIGH confidence without genuine multi-Mock trend data, even with strong quiz evidence everywhere', () => {
    const strongQuiz = { percentage: 90, questionsAnswered: 40, marksAvailable: 80 };
    const input = stableInput({
      subjects: stableInput().subjects.map((s) => ({ ...s, quizEvidence: strongQuiz })),
    });
    const result = calculateProjectedAggregate(input);
    expect(result.confidence).not.toBe('HIGH');
  });

});

describe('calculateProjectedAggregate — insufficient evidence safety', () => {

  it('does not fabricate a fake 0 percentage when a subject has no quiz evidence', () => {
    const result = calculateProjectedAggregate(stableInput());
    const math = result.subjects.find((s) => s.subjectId === 'math')!;
    expect(math.evidenceStrength).toBe('INSUFFICIENT_DATA');
  });

  it('still produces a conservative projection when no subject has any quiz evidence at all', () => {
    const result = calculateProjectedAggregate(stableInput());
    expect(result.projectedAggregate.lowerBound).toBeLessThanOrEqual(result.projectedAggregate.upperBound);
    expect(result.confidence).toBe('LOW');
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
    const rows = Array.from({ length: 10 }, (_, i) => ({ marks: 2, isCorrect: i < 6 }));
    const evidence = poolSubjectQuizEvidence(rows);
    expect(evidence.questionsAnswered).toBe(10);
    expect(evidence.marksAvailable).toBe(20);
    expect(evidence.percentage).toBe(60); // 12/20
  });

  it('returns zero counts and null percentage for no rows', () => {
    const evidence = poolSubjectQuizEvidence([]);
    expect(evidence).toEqual({ percentage: null, questionsAnswered: 0, marksAvailable: 0 });
  });

});
