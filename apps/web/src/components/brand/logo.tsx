import { cn } from "@/lib/utils";

/**
 * EduPulse logo marks. Three candidates are kept while one is chosen; the
 * one in ACTIVE_LOGO is used across the app (sidebar, login, favicon in
 * app/icon.svg). Colours come from the theme tokens in globals.css, so the
 * marks follow any future colour change automatically.
 */
export type LogoOption = "pulse-book" | "pulse-tile" | "pulse-cap";

export const ACTIVE_LOGO: LogoOption = "pulse-book";

export const LOGO_OPTIONS: { id: LogoOption; name: string; idea: string }[] = [
  {
    id: "pulse-book",
    name: "Pulse Book",
    idea: "An open book with a heartbeat line running across it: learning that is measured and alive.",
  },
  {
    id: "pulse-tile",
    name: "Pulse Tile",
    idea: "A bold dark tile with a teal pulse that ends in a bright dot, like a reading on a monitor. Strongest at small sizes.",
  },
  {
    id: "pulse-cap",
    name: "Pulse Cap",
    idea: "A graduation cap above a pulse line: progress towards the BECE and beyond.",
  },
];

interface MarkProps {
  option?: LogoOption;
  className?: string;
  /** Animate the pulse line drawing itself (used on the login page). */
  animated?: boolean;
}

export function LogoMark({ option = ACTIVE_LOGO, className, animated }: MarkProps) {
  const pulse = animated
    ? { strokeDasharray: 60, style: { ["--ep-dash" as string]: 60, animation: "ep-pulse-line 1.4s 0.2s cubic-bezier(0.6,0,0.2,1) both" } }
    : {};

  if (option === "pulse-tile") {
    return (
      <svg viewBox="0 0 48 48" className={cn("h-9 w-9", className)} aria-hidden="true">
        <rect width="48" height="48" rx="13" fill="var(--ink)" />
        <rect x="0.75" y="0.75" width="46.5" height="46.5" rx="12.25" fill="none" stroke="white" strokeOpacity="0.14" strokeWidth="1.5" />
        <path
          d="M8 26h8l3.5-9 5 16 4-12 2.5 5H35"
          fill="none"
          stroke="var(--brand)"
          strokeWidth="3.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          {...pulse}
        />
        <circle cx="39" cy="26" r="3.2" fill="white" />
      </svg>
    );
  }

  if (option === "pulse-cap") {
    return (
      <svg viewBox="0 0 48 48" className={cn("h-9 w-9", className)} aria-hidden="true">
        <rect width="48" height="48" rx="24" fill="var(--brand)" />
        <path d="M24 9.5 41 17l-17 7.5L7 17z" fill="white" />
        <path d="M14 21.5v5.5c0 2.6 4.5 4.5 10 4.5s10-1.9 10-4.5v-5.5L24 26z" fill="white" opacity="0.85" />
        <path d="M38.5 18.5v7" stroke="white" strokeWidth="1.8" strokeLinecap="round" />
        <path
          d="M9 37h8l2.5-4.5 3.5 8 3-6 1.5 2.5H39"
          fill="none"
          stroke="var(--ink)"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          {...pulse}
        />
      </svg>
    );
  }

  // pulse-book (default)
  return (
    <svg viewBox="0 0 48 48" className={cn("h-9 w-9", className)} aria-hidden="true">
      <rect width="48" height="48" rx="13" fill="var(--brand)" />
      <path d="M24 15.5c-3.8-2.6-8.6-3.3-14-2.2v20.5c5.4-1.1 10.2-.4 14 2.2z" fill="white" opacity="0.92" />
      <path d="M24 15.5c3.8-2.6 8.6-3.3 14-2.2v20.5c-5.4-1.1-10.2-.4-14 2.2z" fill="white" opacity="0.78" />
      <path
        d="M6 25.5h8.5l2.6-5.5 4 10 3.4-8 2.2 3.5H42"
        fill="none"
        stroke="var(--ink)"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        {...pulse}
      />
    </svg>
  );
}

interface LogoProps extends MarkProps {
  /** "light" for white/light backgrounds, "dark" for the sidebar and dark panels. */
  tone?: "light" | "dark";
  wordClassName?: string;
}

export function Logo({ option, className, animated, tone = "light", wordClassName }: LogoProps) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark option={option} animated={animated} />
      <span
        className={cn(
          "text-xl font-semibold tracking-tight",
          tone === "dark" ? "text-ink-foreground" : "text-foreground",
          wordClassName,
        )}
      >
        Edu<span className={tone === "dark" ? "text-brand-sky" : "text-brand"}>Pulse</span>
      </span>
    </span>
  );
}
