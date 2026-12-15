export interface MockGradingTier {
  readonly grade: number;
  readonly minPercentage: number;
}

/**
 * EduPulse Mock grading scale.
 *
 * This is EduPulse's OWN, product-defined grading scale for Mock results —
 * a fixed, criterion-referenced (percentage-threshold) scale used purely to
 * give a deterministic Mock grade inside EduPulse.
 *
 * IMPORTANT — THIS IS NOT THE OFFICIAL WAEC/BECE GRADING TABLE.
 * Real BECE grading uses WAEC's norm-referenced (cohort-relative) Stanine
 * system, which has no fixed, publicly-published percentage boundaries —
 * a fixed table like this one cannot reproduce it, and never should be
 * described as doing so. Never present this scale, or any grade produced
 * from it, as an official WAEC grading conversion or a guaranteed WAEC
 * grade. It exists only to give BECE Pulse a deterministic, explainable
 * Mock grade inside EduPulse.
 *
 * Ordered highest grade first; each `minPercentage` is an INCLUSIVE lower
 * bound (percentage >= minPercentage), checked from the top down.
 */
export const MOCK_GRADING_SCALE: readonly MockGradingTier[] = [
  { grade: 1, minPercentage: 80 },
  { grade: 2, minPercentage: 70 },
  { grade: 3, minPercentage: 65 },
  { grade: 4, minPercentage: 60 },
  { grade: 5, minPercentage: 55 },
  { grade: 6, minPercentage: 50 },
  { grade: 7, minPercentage: 45 },
  { grade: 8, minPercentage: 40 },
  { grade: 9, minPercentage: 0 },
];

/**
 * The EduPulse Mock grading scale above has been product-approved (see the
 * BECE Pulse grading-rule diagnosis). `rawScoreToGrade` uses
 * MOCK_GRADING_SCALE whenever this is true; while false, it deliberately
 * returns null rather than fabricating a grade.
 */
export const MOCK_GRADING_SCALE_APPROVED = true;

/**
 * Validates that a grading scale is well-formed:
 * - contains exactly grades 1-9, in that order;
 * - every threshold lies within [0, 100];
 * - thresholds strictly descend from grade 1 to grade 9;
 * - grade 9's threshold is exactly 0.
 *
 * Ordering + strictly-descending + a 0 floor together guarantee no gaps
 * and no overlaps by construction: under "first tier (from the top) whose
 * minPercentage the score meets or exceeds", every percentage in [0, 100]
 * matches exactly one tier.
 *
 * Throws a plain Error (not a Nest exception — this module is a
 * framework-free pure utility) describing exactly what is malformed.
 */
export function validateMockGradingScale(
  scale: readonly MockGradingTier[],
): void {

  if (scale.length !== 9) {
    throw new Error(
      `Mock grading scale must contain exactly 9 tiers, found ${scale.length}`,
    );
  }

  for (let index = 0; index < scale.length; index++) {

    const tier = scale[index];
    const expectedGrade = index + 1;

    if (tier.grade !== expectedGrade) {
      throw new Error(
        `Mock grading scale must be ordered Grade 1..9; expected grade ${expectedGrade} at position ${index}, found ${tier.grade}`,
      );
    }

    if (tier.minPercentage < 0 || tier.minPercentage > 100) {
      throw new Error(
        `Mock grading scale threshold for grade ${tier.grade} must be between 0 and 100, found ${tier.minPercentage}`,
      );
    }

    if (index > 0 && tier.minPercentage >= scale[index - 1].minPercentage) {
      throw new Error(
        `Mock grading scale thresholds must strictly descend from grade 1 to grade 9; grade ${tier.grade}'s threshold (${tier.minPercentage}) does not fall below grade ${scale[index - 1].grade}'s (${scale[index - 1].minPercentage})`,
      );
    }

  }

  const lowestTier = scale[scale.length - 1];

  if (lowestTier.minPercentage !== 0) {
    throw new Error(
      `Mock grading scale's lowest grade (${lowestTier.grade}) must have a minPercentage of 0, found ${lowestTier.minPercentage}`,
    );
  }

}

// Fail fast at module load if the constant above is ever edited into an
// invalid shape, rather than silently producing wrong grades later.
validateMockGradingScale(MOCK_GRADING_SCALE);
