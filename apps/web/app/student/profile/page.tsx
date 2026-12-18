"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowDownRight, ArrowRight, ArrowUpRight, Award, Info, Minus, Target, Trophy } from "lucide-react";

import { getStudentStanding, type StudentStanding } from "@/services/insights.service";
import {
  getStudentProjectedAggregate,
  type StudentProjectedAggregate,
} from "@/services/bece-pulse-student.service";
import { PageLoader } from "@/components/ui/page-loader";
import { CountUp } from "@/components/ui/count-up";
import { cn } from "@/lib/utils";

function ordinal(n: number) {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`;
}

const CONFIDENCE_LABEL = { LOW: "Low confidence", MODERATE: "Moderate confidence", HIGH: "High confidence" };

function projectionHint(projection: StudentProjectedAggregate | null): string {
  const p = projection?.projectedAggregate;
  if (projection?.status !== "AVAILABLE" || !p || !projection.confidence) return "Needs a finalised mock";
  const basis =
    projection.mocksUsed === 1
      ? "From your latest mock"
      : p.lowerBound === p.upperBound
        ? `Same in your last ${projection.mocksUsed} mocks`
        : `Most likely ${p.mostLikely} · last ${projection.mocksUsed} mocks`;
  return `${basis} · ${CONFIDENCE_LABEL[projection.confidence]}`;
}

export default function StudentProfilePage() {
  const [standing, setStanding] = useState<StudentStanding | null>(null);
  const [projection, setProjection] = useState<StudentProjectedAggregate | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([getStudentStanding(), getStudentProjectedAggregate().catch(() => null)])
      .then(([s, p]) => {
        setStanding(s);
        setProjection(p);
      })
      .catch((err) => setError(err.response?.data?.message || "Failed to load your profile."));
  }, []);

  if (error) return <p className="text-destructive">{error}</p>;
  if (!standing) return <PageLoader label="Loading your profile…" />;

  const { student, latest, mocks } = standing;
  const taken = mocks.filter((m) => m.aggregate !== null);
  const initials = student.name
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2);

  return (
    <div className="mx-auto max-w-5xl">
      {/* Identity + current position */}
      <div className="relative overflow-hidden rounded-2xl bg-ink p-6 text-ink-foreground sm:p-8">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full opacity-40 blur-3xl"
          style={{ background: "radial-gradient(circle, var(--brand), transparent 70%)" }}
        />
        <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary text-xl font-semibold text-primary-foreground">
              {initials}
            </span>
            <div>
              <h1 className="text-2xl font-semibold">{student.name}</h1>
              <p className="mt-1 text-sm text-ink-foreground/70">
                {[student.studentId, student.className, student.schoolName].filter(Boolean).join(" · ")}
              </p>
            </div>
          </div>

          {latest && latest.position !== null ? (
            <div className="text-left sm:text-right">
              <p className="text-xs uppercase tracking-wider text-ink-foreground/60">Class position · {latest.name}</p>
              <p className="mt-1 text-4xl font-bold">
                <CountUp value={latest.position} />
                <span className="text-2xl">{ordinal(latest.position).replace(String(latest.position), "")}</span>
                <span className="ml-2 text-base font-normal text-ink-foreground/60">of {latest.classSize}</span>
              </p>
              <Movement change={standing.positionChange} unit="place" />
            </div>
          ) : null}
        </div>
      </div>

      {taken.length === 0 ? (
        <div className="ep-card mt-6 flex flex-col items-center px-6 py-12 text-center">
          <Trophy className="h-10 w-10 text-muted-foreground/50" />
          <p className="mt-3 font-semibold">No ranking yet</p>
          <p className="mt-1 max-w-md text-sm text-muted-foreground">
            Your class position appears here once your teachers have entered and finalised the results of a BECE mock.
          </p>
        </div>
      ) : (
        <>
          <div className="ep-stagger mt-6 grid gap-4 md:grid-cols-3">
            <StatCard icon={Award} label="Latest aggregate" hint="Lower is better (6 is the best)">
              <CountUp value={latest!.aggregate!} />
              <Movement change={standing.aggregateChange} unit="point" compact />
            </StatCard>
            <StatCard icon={Trophy} label="Class average" hint={`${latest!.name}`}>
              <CountUp value={latest!.classAverage} decimals={1} />
            </StatCard>
            <StatCard icon={Target} label="Projected aggregate" hint={projectionHint(projection)}>
              {projection?.status === "AVAILABLE" && projection.projectedAggregate ? (
                projection.projectedAggregate.lowerBound === projection.projectedAggregate.upperBound ? (
                  <CountUp value={projection.projectedAggregate.lowerBound} />
                ) : (
                  <span>
                    {projection.projectedAggregate.lowerBound}–{projection.projectedAggregate.upperBound}
                  </span>
                )
              ) : (
                <span className="text-muted-foreground">—</span>
              )}
            </StatCard>
          </div>

          <section className="ep-card mt-6 p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-semibold">Ranking by mock</h2>
              <p className="text-xs text-muted-foreground">Based only on BECE mock results</p>
            </div>

            {taken.length > 1 && <PositionChart mocks={taken.map((m) => ({ name: m.name, position: m.position!, size: m.classSize }))} />}

            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="py-2 pr-4 font-medium">Mock</th>
                    <th className="py-2 pr-4 font-medium">Your aggregate</th>
                    <th className="py-2 pr-4 font-medium">Position</th>
                    <th className="py-2 pr-4 font-medium">Class average</th>
                    <th className="py-2 font-medium">Best in class</th>
                  </tr>
                </thead>
                <tbody>
                  {[...mocks].reverse().map((m) => (
                    <tr key={m.mockId} className="ep-row border-b last:border-b-0">
                      <td className="py-3 pr-4">
                        <p className="font-medium">{m.name}</p>
                        {m.date && <p className="text-xs text-muted-foreground">{new Date(m.date).toLocaleDateString()}</p>}
                      </td>
                      <td className="py-3 pr-4 font-semibold">{m.aggregate ?? "—"}</td>
                      <td className="py-3 pr-4">
                        {m.position ? (
                          <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-semibold", m.position <= 3 ? "bg-brand-soft text-brand-strong" : "bg-muted")}>
                            {ordinal(m.position)} of {m.classSize}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">Not ranked</span>
                        )}
                      </td>
                      <td className="py-3 pr-4">{m.classAverage}</td>
                      <td className="py-3">{m.classBest}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <ClassRanking mocks={taken} />

          {projection?.status === "AVAILABLE" && (
            <section className="ep-card mt-6 p-6">
              <div className="flex items-start gap-3">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
                <div className="text-sm">
                  <p className="font-medium">About your projected aggregate</p>
                  <p className="mt-1 text-muted-foreground">
                    {projection.explanation ?? "An estimate based on your mock results so far."} It is an EduPulse estimate,
                    not an official WAEC result.
                  </p>
                  <Link href="/student/bece-pulse" className="ep-btn-outline mt-3 inline-flex items-center gap-1 rounded-full px-4 py-1.5 text-sm font-medium">
                    See subject by subject <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}

function ClassRanking({ mocks }: { mocks: StudentStanding["mocks"] }) {
  const [selected, setSelected] = useState(mocks.length - 1);
  const mock = mocks[selected];
  if (!mock) return null;
  const you = mock.ranking.find((r) => r.isYou);

  return (
    <section className="ep-card mt-6 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 p-6 pb-4">
        <div>
          <h2 className="text-lg font-semibold">Class ranking</h2>
          <p className="text-sm text-muted-foreground">
            {you ? `You are ${ordinal(you.position)} of ${mock.ranking.length} in ${mock.name}.` : mock.name}
          </p>
        </div>
        {mocks.length > 1 && (
          <div className="flex flex-wrap gap-2">
            {mocks.map((m, i) => (
              <button
                key={m.mockId}
                onClick={() => setSelected(i)}
                className={cn(
                  "rounded-full border px-3 py-1 text-sm transition-colors",
                  i === selected ? "border-brand bg-primary text-primary-foreground" : "hover:bg-muted",
                )}
              >
                {m.name}
              </button>
            ))}
          </div>
        )}
      </div>
      <ol className="border-t">
        {mock.ranking.map((r) => (
          <li
            key={`${r.position}-${r.name}`}
            className={cn(
              "ep-row flex items-center gap-4 border-b px-6 py-3 last:border-b-0",
              r.isYou && "bg-brand/15 font-semibold",
            )}
          >
            <span
              className={cn(
                "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm",
                r.position <= 3 ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
              )}
            >
              {r.position}
            </span>
            <span className="flex-1">
              {r.name}
              {r.isYou && <span className="ml-2 rounded-full bg-primary px-2 py-0.5 text-[11px] font-medium text-primary-foreground">You</span>}
            </span>
            <span className="text-sm text-muted-foreground">
              Aggregate <span className="font-semibold text-foreground">{r.aggregate}</span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function StatCard({
  icon: Icon,
  label,
  hint,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  hint: string;
  children: React.ReactNode;
}) {
  return (
    <div className="ep-card p-6">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Icon className="h-4 w-4 text-brand" /> {label}
      </div>
      <div className="mt-2 flex items-baseline gap-2 text-3xl font-bold">{children}</div>
      <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
    </div>
  );
}

/** Positive change = better (moved up, or a smaller aggregate). */
function Movement({ change, unit, compact }: { change: number | null; unit: string; compact?: boolean }) {
  if (change === null) return null;
  const Icon = change > 0 ? ArrowUpRight : change < 0 ? ArrowDownRight : Minus;
  const text =
    change === 0
      ? "No change"
      : `${change > 0 ? "Up" : "Down"} ${Math.abs(change)} ${unit}${Math.abs(change) === 1 ? "" : "s"}`;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 font-medium",
        compact ? "text-xs" : "mt-1 text-sm",
        change > 0 ? "text-brand" : change < 0 ? "text-destructive" : "text-muted-foreground",
      )}
    >
      <Icon className="h-3.5 w-3.5" />
      {compact ? (change === 0 ? "same" : `${change > 0 ? "−" : "+"}${Math.abs(change)}`) : text}
    </span>
  );
}

function PositionChart({ mocks }: { mocks: { name: string; position: number; size: number }[] }) {
  const w = 520;
  const h = 140;
  const pad = 28;
  const maxSize = Math.max(...mocks.map((m) => m.size));
  const x = (i: number) => pad + (i * (w - pad * 2)) / Math.max(1, mocks.length - 1);
  // Position 1 at the top.
  const y = (p: number) => pad + ((p - 1) / Math.max(1, maxSize - 1)) * (h - pad * 2);
  const points = mocks.map((m, i) => `${x(i)},${y(m.position)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="mt-4 h-36 w-full" aria-label="Class position by mock">
      <line x1={pad} x2={w - pad} y1={y(1)} y2={y(1)} stroke="var(--border)" strokeDasharray="4 4" />
      <text x={4} y={y(1) + 4} fontSize="10" fill="var(--muted-foreground)">1st</text>
      <polyline
        points={points}
        fill="none"
        stroke="var(--brand)"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray="900"
        style={{ ["--ep-dash" as string]: 900, animation: "ep-pulse-line 1.2s ease-out both" }}
      />
      {mocks.map((m, i) => (
        <g key={m.name}>
          <circle cx={x(i)} cy={y(m.position)} r="6" fill="var(--card)" stroke="var(--brand)" strokeWidth="3" />
          <text x={x(i)} y={y(m.position) - 12} textAnchor="middle" fontSize="12" fontWeight="600" fill="var(--foreground)">
            {ordinal(m.position)}
          </text>
          <text x={x(i)} y={h - 4} textAnchor="middle" fontSize="10" fill="var(--muted-foreground)">
            {m.name}
          </text>
        </g>
      ))}
    </svg>
  );
}
