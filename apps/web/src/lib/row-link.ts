import type { KeyboardEvent } from "react";

/**
 * Props that make a table row (or any block) open something when clicked,
 * with Enter/Space working from the keyboard too. Pair with the
 * `ep-row ep-row-link` classes.
 */
export function rowLink(open: () => void) {
  return {
    role: "link" as const,
    tabIndex: 0,
    onClick: open,
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        open();
      }
    },
  };
}
