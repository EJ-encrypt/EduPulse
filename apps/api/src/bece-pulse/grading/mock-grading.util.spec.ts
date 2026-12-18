import { rawScoreToGrade } from './mock-grading.util';
import {
  MOCK_GRADING_SCALE,
  MOCK_GRADING_SCALE_APPROVED,
  validateMockGradingScale,
  type MockGradingTier,
} from './mock-grading.constants';

describe('rawScoreToGrade — basic grades (out of 100)', () => {
  it('100% -> Grade 1', () => {
    expect(rawScoreToGrade(100, 100)).toBe(1);
  });

  it('80% (exact boundary) -> Grade 1', () => {
    expect(rawScoreToGrade(80, 100)).toBe(1);
  });

  it('79.99% (just under Grade 1) -> Grade 2', () => {
    expect(rawScoreToGrade(79.99, 100)).toBe(2);
  });

  it('70% (exact boundary) -> Grade 2', () => {
    expect(rawScoreToGrade(70, 100)).toBe(2);
  });

  it('69.99% (just under Grade 2) -> Grade 3', () => {
    expect(rawScoreToGrade(69.99, 100)).toBe(3);
  });

  it('65% (exact boundary) -> Grade 3', () => {
    expect(rawScoreToGrade(65, 100)).toBe(3);
  });

  it('64.99% (just under Grade 3) -> Grade 4', () => {
    expect(rawScoreToGrade(64.99, 100)).toBe(4);
  });

  it('60% (exact boundary) -> Grade 4', () => {
    expect(rawScoreToGrade(60, 100)).toBe(4);
  });

  it('59.99% (just under Grade 4) -> Grade 5', () => {
    expect(rawScoreToGrade(59.99, 100)).toBe(5);
  });

  it('55% (exact boundary) -> Grade 5', () => {
    expect(rawScoreToGrade(55, 100)).toBe(5);
  });

  it('54.99% (just under Grade 5) -> Grade 6', () => {
    expect(rawScoreToGrade(54.99, 100)).toBe(6);
  });

  it('50% (exact boundary) -> Grade 6', () => {
    expect(rawScoreToGrade(50, 100)).toBe(6);
  });

  it('49.99% (just under Grade 6) -> Grade 7', () => {
    expect(rawScoreToGrade(49.99, 100)).toBe(7);
  });

  it('45% (exact boundary) -> Grade 7', () => {
    expect(rawScoreToGrade(45, 100)).toBe(7);
  });

  it('44.99% (just under Grade 7) -> Grade 8', () => {
    expect(rawScoreToGrade(44.99, 100)).toBe(8);
  });

  it('40% (exact boundary) -> Grade 8', () => {
    expect(rawScoreToGrade(40, 100)).toBe(8);
  });

  it('39.99% (just under Grade 8) -> Grade 9', () => {
    expect(rawScoreToGrade(39.99, 100)).toBe(9);
  });

  it('below 40% -> Grade 9', () => {
    expect(rawScoreToGrade(20, 100)).toBe(9);
  });

  it('0% -> Grade 9', () => {
    expect(rawScoreToGrade(0, 100)).toBe(9);
  });
});

describe('rawScoreToGrade — normalization for non-100 maxScore', () => {
  it('40/50 = 80% -> Grade 1', () => {
    expect(rawScoreToGrade(40, 50)).toBe(1);
  });

  it('35/50 = 70% -> Grade 2', () => {
    expect(rawScoreToGrade(35, 50)).toBe(2);
  });

  it('32.5/50 = 65% -> Grade 3', () => {
    expect(rawScoreToGrade(32.5, 50)).toBe(3);
  });

  it('30/50 = 60% -> Grade 4', () => {
    expect(rawScoreToGrade(30, 50)).toBe(4);
  });

  it('49.5/50 = 99% -> Grade 1', () => {
    expect(rawScoreToGrade(49.5, 50)).toBe(1);
  });
});

describe('rawScoreToGrade — decimal handling and unrounded comparison', () => {
  it('produces a correct grade for a non-integer percentage', () => {
    // 33 / 97 * 100 = 34.0206...%
    expect(rawScoreToGrade(33, 97)).toBe(9);
  });

  it('does not round the percentage before comparing against a boundary', () => {
    // 79.995% rounds to 80.00% at 2 decimal places, which would wrongly
    // read as Grade 1 if rounded first. Unrounded, it is still < 80, so
    // it must remain Grade 2.
    expect(rawScoreToGrade(79.995, 100)).toBe(2);
  });

  it('does not round a just-above-boundary percentage down incorrectly either', () => {
    // 80.001% must round to 80.00% but is genuinely >= 80 either way.
    expect(rawScoreToGrade(80.001, 100)).toBe(1);
  });
});

describe('rawScoreToGrade — invalid inputs are rejected, never clamped', () => {
  it('rejects maxScore = 0', () => {
    expect(() => rawScoreToGrade(0, 0)).toThrow(
      'maxScore must be greater than 0',
    );
  });

  it('rejects a negative maxScore', () => {
    expect(() => rawScoreToGrade(0, -10)).toThrow(
      'maxScore must be greater than 0',
    );
  });

  it('rejects a negative rawScore', () => {
    expect(() => rawScoreToGrade(-5, 100)).toThrow(
      'rawScore cannot be negative',
    );
  });

  it('rejects rawScore greater than maxScore, rather than clamping to 100%', () => {
    expect(() => rawScoreToGrade(101, 100)).toThrow(
      'rawScore cannot exceed maxScore',
    );
  });
});

describe('rawScoreToGrade — grading scale approval state', () => {
  it('the approved scale is active (no valid input returns null)', () => {
    expect(MOCK_GRADING_SCALE_APPROVED).toBe(true);
    expect(rawScoreToGrade(72, 100)).not.toBeNull();
  });
});

describe('MOCK_GRADING_SCALE integrity', () => {
  it('contains exactly grades 1 through 9, in order', () => {
    expect(MOCK_GRADING_SCALE.map((tier) => tier.grade)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9,
    ]);
  });

  it('thresholds strictly descend from grade 1 to grade 9', () => {
    for (let i = 1; i < MOCK_GRADING_SCALE.length; i++) {
      expect(MOCK_GRADING_SCALE[i].minPercentage).toBeLessThan(
        MOCK_GRADING_SCALE[i - 1].minPercentage,
      );
    }
  });

  it('grade 9 begins at 0', () => {
    expect(MOCK_GRADING_SCALE[MOCK_GRADING_SCALE.length - 1]).toEqual({
      grade: 9,
      minPercentage: 0,
    });
  });

  it('every threshold is within [0, 100]', () => {
    for (const tier of MOCK_GRADING_SCALE) {
      expect(tier.minPercentage).toBeGreaterThanOrEqual(0);
      expect(tier.minPercentage).toBeLessThanOrEqual(100);
    }
  });

  it('the real scale passes its own validator without throwing', () => {
    expect(() => validateMockGradingScale(MOCK_GRADING_SCALE)).not.toThrow();
  });
});

describe('validateMockGradingScale — rejects malformed scales', () => {
  function scaleOf(overrides: Partial<MockGradingTier>[]): MockGradingTier[] {
    return MOCK_GRADING_SCALE.map((tier, index) => ({
      ...tier,
      ...(overrides[index] ?? {}),
    }));
  }

  it('rejects a scale with the wrong number of tiers', () => {
    expect(() =>
      validateMockGradingScale(MOCK_GRADING_SCALE.slice(0, 8)),
    ).toThrow(/exactly 9 tiers/);
  });

  it('rejects a scale where a threshold equals the tier above it (no strict descent)', () => {
    const malformed = scaleOf([{}, { minPercentage: 80 }]); // grade 2 == grade 1's threshold (80)
    expect(() => validateMockGradingScale(malformed)).toThrow(
      /strictly descend/,
    );
  });

  it('rejects a scale with overlapping/ascending thresholds', () => {
    const malformed = scaleOf([{ minPercentage: 60 }, { minPercentage: 70 }]);
    expect(() => validateMockGradingScale(malformed)).toThrow(
      /strictly descend/,
    );
  });

  it("rejects a scale whose lowest grade doesn't start at 0", () => {
    const malformed = scaleOf(
      MOCK_GRADING_SCALE.map((_, i) => (i === 8 ? { minPercentage: 5 } : {})),
    );
    expect(() => validateMockGradingScale(malformed)).toThrow(
      /must have a minPercentage of 0/,
    );
  });

  it('rejects a scale with an out-of-range threshold', () => {
    const malformed = scaleOf([{ minPercentage: 120 }]);
    expect(() => validateMockGradingScale(malformed)).toThrow(
      /between 0 and 100/,
    );
  });

  it('rejects a scale not ordered Grade 1..9', () => {
    const malformed = scaleOf([{ grade: 2 }]);
    expect(() => validateMockGradingScale(malformed)).toThrow(
      /ordered Grade 1..9/,
    );
  });
});
