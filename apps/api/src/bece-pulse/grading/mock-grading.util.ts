import {
  MOCK_GRADING_SCALE,
  MOCK_GRADING_SCALE_APPROVED,
} from './mock-grading.constants';

/**
 * Converts a raw external Mock score into an EduPulse Mock grade (1-9),
 * using MOCK_GRADING_SCALE — EduPulse's own criterion-referenced grading
 * scale. This is NOT the official WAEC BECE grading system (see the doc
 * comment on MOCK_GRADING_SCALE in mock-grading.constants.ts).
 *
 * percentage = (rawScore / maxScore) * 100, compared against scale
 * boundaries WITHOUT rounding first — a score just under a threshold
 * (e.g. 79.995%) must never be nudged into the tier above it by premature
 * rounding.
 *
 * Throws a plain Error for invalid input (this is a framework-free pure
 * utility, not a Nest provider). apps/api/src/bece-pulse/mock-result.
 * service.ts already validates rawScore/maxScore before ever calling this
 * function and turns invalid input into a BadRequestException there —
 * this function's own validation is a defensive backstop, not the primary
 * user-facing error path.
 */
export function rawScoreToGrade(
  rawScore: number,
  maxScore: number,
): number | null {

  if (maxScore <= 0) {
    throw new Error('maxScore must be greater than 0');
  }

  if (rawScore < 0) {
    throw new Error('rawScore cannot be negative');
  }

  if (rawScore > maxScore) {
    throw new Error('rawScore cannot exceed maxScore');
  }

  if (!MOCK_GRADING_SCALE_APPROVED) {
    return null;
  }

  const percentage = (rawScore / maxScore) * 100;

  const tier = MOCK_GRADING_SCALE.find(
    (candidate) => percentage >= candidate.minPercentage,
  );

  if (!tier) {
    // Unreachable with a valid scale (grade 9 floors at 0, and percentage
    // is always >= 0 here) — never fabricate a grade if it somehow is.
    throw new Error(
      `No grading tier matched percentage ${percentage} — check MOCK_GRADING_SCALE`,
    );
  }

  return tier.grade;

}
