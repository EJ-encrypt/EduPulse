/** "18 December 2026", or null when there is no date. */
export function formatDate(date: string | null | undefined): string | null {
  if (!date) return null;
  return new Date(date).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}
