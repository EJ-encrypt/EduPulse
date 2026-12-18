/**
 * One set of words and colours for topic mastery, used on every page.
 * The API decides the level with a single rule (api/src/performance/topic-mastery.ts):
 * at least 5 answers, then Needs work < 50% ≤ Developing < 70% ≤ Proficient < 85% ≤ Strong.
 */
export type TopicLevel = "WEAK" | "DEVELOPING" | "PROFICIENT" | "STRONG" | "INSUFFICIENT_DATA";

export const TOPIC_LEVEL: Record<TopicLevel, { label: string; badge: string; bar: string; dot: string }> = {
  WEAK: { label: "Needs work", badge: "bg-destructive/10 text-destructive", bar: "bg-destructive", dot: "bg-destructive" },
  DEVELOPING: {
    label: "Developing",
    badge: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
    bar: "bg-amber-500",
    dot: "bg-amber-500",
  },
  PROFICIENT: { label: "Proficient", badge: "bg-brand-soft text-brand-strong", bar: "bg-brand", dot: "bg-brand" },
  STRONG: { label: "Strong", badge: "bg-primary text-primary-foreground", bar: "bg-primary", dot: "bg-primary" },
  INSUFFICIENT_DATA: {
    label: "Not enough answers yet",
    badge: "bg-muted text-muted-foreground",
    bar: "bg-muted-foreground/40",
    dot: "bg-muted-foreground/40",
  },
};

/** Lower-case statuses from the insights API map onto the same levels. */
export function levelOf(status: string): TopicLevel {
  if (status === "not_enough_data") return "INSUFFICIENT_DATA";
  const upper = status.toUpperCase();
  return upper in TOPIC_LEVEL ? (upper as TopicLevel) : "INSUFFICIENT_DATA";
}
