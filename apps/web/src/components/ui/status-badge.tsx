/** Small pill for a status such as "Published" (green) or "Draft" (gray). */
export function StatusBadge({ label, tone }: { label: string; tone: "green" | "gray" }) {
  return (
    <span
      className={`rounded-full px-2 py-0.5 text-xs font-medium ${
        tone === "green" ? "bg-brand-soft text-brand-strong" : "bg-muted text-muted-foreground"
      }`}
    >
      {label}
    </span>
  );
}
