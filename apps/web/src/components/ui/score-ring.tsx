"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

/** Circular percentage indicator that animates in. */
export function ScoreRing({
  percent,
  size = 56,
  stroke = 6,
  className,
  label,
}: {
  percent: number;
  size?: number;
  stroke?: number;
  className?: string;
  label?: React.ReactNode;
}) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(Math.max(0, Math.min(100, percent))));
    return () => cancelAnimationFrame(id);
  }, [percent]);

  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const tone =
    percent >= 70 ? "var(--brand)" : percent >= 50 ? "oklch(0.75 0.15 75)" : "oklch(0.63 0.2 25)";

  return (
    <span className={cn("relative inline-flex shrink-0 items-center justify-center", className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--muted)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={tone}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c - (shown / 100) * c}
          style={{ transition: "stroke-dashoffset 0.9s cubic-bezier(0.2,0.7,0.2,1)" }}
        />
      </svg>
      <span className="absolute text-xs font-semibold">{label ?? `${Math.round(percent)}%`}</span>
    </span>
  );
}
