/**
 * Class positions for aggregates that are already sorted best (lowest) first.
 * Equal aggregates share a position and the next one skips: 1, 1, 3.
 */
export function positionsFor(sortedAggregates: number[]): number[] {
  return sortedAggregates.map((value, i) =>
    i > 0 && value === sortedAggregates[i - 1] ? sortedAggregates.indexOf(value) + 1 : i + 1,
  );
}
