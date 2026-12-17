"use client";

import { CountUp } from "./count-up";

/** Counts up when given a number; renders anything else unchanged. */
export function AnimatedValue({ value, suffix = "" }: { value: unknown; suffix?: string }) {
  if (typeof value === "number" && Number.isFinite(value)) {
    const decimals = Number.isInteger(value) ? 0 : 1;
    return <CountUp value={value} decimals={decimals} suffix={suffix} />;
  }
  return (
    <>
      {value as React.ReactNode}
      {suffix}
    </>
  );
}
