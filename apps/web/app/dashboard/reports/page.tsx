"use client";
import { errorMessage } from "@/lib/errors";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, GraduationCap, Target, TrendingDown, TrendingUp } from "lucide-react";

import { getAdminReports, type AdminReports, type ClassReport } from "@/services/insights.service";
import { PageLoader } from "@/components/ui/page-loader";
import { ScoreRing } from "@/components/ui/score-ring";
import { cn } from "@/lib/utils";

// Best band first. Colours come from theme tokens.
const BAND_COLOURS = ["bg-brand", "bg-brand/55", "bg-amber-500", "bg-destructive"];

function Stat({ icon: Icon, label, value, href, hint }: { icon: typeof Target; label: string; value: string | number; href?: string; hint?: string }) {
  const body = (
    <>
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Icon className="h-4 w-4 text-brand" /> {label}
        {href && <ArrowRight className="ml-auto h-4 w-4 transition-transform group-hover:translate-x-1 group-hover:text-primary" />}
      </div>
      <p className="mt-2 text-3xl font-bold tracking-tight">{value}</p>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </>
  );
  return href ? (
    <Link href={href} className="ep-card group block p-5">
      {body}
    </Link>
  ) : (
    <div className="ep-card p-5">{body}</div>
  );
}

function BandsBar({ bands }: { bands: { key: string; label: string; count: number }[] }) {
  const total = bands.reduce((s, b) => s + b.count, 0);
  if (!total) return null;
  return (
    <div>
      <div className="flex h-3 overflow-hidden rounded-full bg-muted">
        {bands.map((b, i) =>
          b.count ? (
            <div
              key={b.key}
              title={`${b.label}: ${b.count}`}
              className={cn("h-full transition-[width] duration-700", BAND_COLOURS[i] ?? "bg-muted-foreground")}
              style={{ width: `${(b.count / total) * 100}%` }}
            />
          ) : null,
        )}
      </div>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        {bands.map((b, i) => (
          <span key={b.key} className="inline-flex items-center gap-1.5">
            <span className={cn("h-2 w-2 rounded-full", BAND_COLOURS[i])} />
            {b.label}: <strong className="text-foreground">{b.count}</strong>
          </span>
        ))}
      </div>
    </div>
  );
}

function ClassCard({ c }: { c: ClassReport }) {
  const mock = c.latestMock;
  return (
    <article className="ep-card p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold">{c.className}</h2>
          <p className="text-sm text-muted-foreground">
            {c.students} students · {c.activeStudents} active
          </p>
        </div>
        {c.averageQuizScore !== null && (
          <div className="text-center">
            <ScoreRing percent={c.averageQuizScore} size={56} stroke={5} />
            <p className="mt-1 text-xs text-muted-foreground">Quiz avg</p>
          </div>
        )}
      </div>

      <dl className="mt-5 grid grid-cols-3 gap-3 text-sm">
        <div className="rounded-lg bg-muted/50 p-3">
          <dt className="text-xs text-muted-foreground">Quizzes</dt>
          <dd className="mt-0.5 font-semibold">{c.quizzesPublished}</dd>
        </div>
        <div className="rounded-lg bg-muted/50 p-3">
          <dt className="text-xs text-muted-foreground">Participation</dt>
          <dd className="mt-0.5 font-semibold">{c.quizParticipation}%</dd>
        </div>
        <div className="rounded-lg bg-muted/50 p-3">
          <dt className="text-xs text-muted-foreground">Practice (30 days)</dt>
          <dd className="mt-0.5 font-semibold">
            {c.practiceSessions30d} <span className="font-normal text-muted-foreground">by {c.practiceStudents30d}</span>
          </dd>
        </div>
      </dl>

      <div className="mt-5 border-t pt-5">
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          <GraduationCap className="h-4 w-4 text-brand" /> BECE mocks
        </h3>
        {!mock ? (
          <p className="mt-2 text-sm text-muted-foreground">No finalised mock results yet.</p>
        ) : (
          <>
            <div className="mt-3 flex flex-wrap items-end gap-x-6 gap-y-2">
              <div>
                <p className="text-xs text-muted-foreground">{mock.name} · average aggregate</p>
                <p className="text-3xl font-bold">{mock.averageAggregate}</p>
              </div>
              {mock.averageChange !== null && mock.averageChange !== 0 && (
                <span
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium",
                    mock.averageChange > 0 ? "bg-brand-soft text-brand-strong" : "bg-destructive/10 text-destructive",
                  )}
                >
                  {mock.averageChange > 0 ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}
                  {Math.abs(mock.averageChange)} {mock.averageChange > 0 ? "better" : "worse"} than last mock
                </span>
              )}
              <p className="text-sm text-muted-foreground">
                Best {mock.bestAggregate} · Worst {mock.worstAggregate} · {mock.studentsGraded} graded
              </p>
            </div>
            <div className="mt-4">
              <BandsBar bands={mock.bands} />
            </div>
            {c.mockHistory.length > 1 && (
              <p className="mt-3 text-xs text-muted-foreground">
                History: {c.mockHistory.map((m) => `${m.name} ${m.averageAggregate}`).join(" → ")}
              </p>
            )}
            <Link
              href={`/dashboard/bece-pulse/mocks/${mock.mockId}/classes/${c.classId}`}
              className="ep-btn-outline mt-4 inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-medium"
            >
              Student results <ArrowRight className="h-4 w-4" />
            </Link>
          </>
        )}
      </div>

      <div className="mt-5 border-t pt-5">
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          <BookOpen className="h-4 w-4 text-brand" /> Subjects (quiz averages)
        </h3>
        {c.subjects.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">No quiz results yet.</p>
        ) : (
          <ul className="mt-3 space-y-2.5">
            {c.subjects.map((s) => (
              <li key={s.subject}>
                <div className="flex justify-between text-sm">
                  <span>
                    {s.subject}
                    {c.strongestSubject?.subject === s.subject && c.subjects.length > 1 && (
                      <span className="ml-2 rounded-full bg-brand-soft px-2 py-0.5 text-[11px] text-brand-strong">Strongest</span>
                    )}
                    {c.weakestSubject?.subject === s.subject && c.subjects.length > 1 && s.average < 60 && (
                      <span className="ml-2 rounded-full bg-destructive/10 px-2 py-0.5 text-[11px] text-destructive">Needs attention</span>
                    )}
                  </span>
                  <span className="font-semibold">{s.average}%</span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
                  <div
                    className={cn("h-full rounded-full", s.average < 50 ? "bg-destructive" : s.average < 70 ? "bg-amber-500" : "bg-brand")}
                    style={{ width: `${Math.max(2, s.average)}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </article>
  );
}

export default function ReportsPage() {
  const [data, setData] = useState<AdminReports | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    getAdminReports()
      .then(setData)
      .catch((err) => setError(errorMessage(err, "Failed to load reports.")));
  }, []);

  if (error) return <div className="p-4 sm:p-6 lg:p-8 text-destructive">{error}</div>;
  if (!data) return <PageLoader label="Building school report…" />;

  const t = data.totals;
  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <h1 className="text-3xl font-bold tracking-tight">Reports</h1>
      <p className="mt-1 text-muted-foreground">How every class in your school is doing, from quizzes, practice and BECE mocks.</p>

      <div className="ep-stagger mt-6 grid gap-4 sm:grid-cols-2">
        <Stat
          icon={BookOpen}
          label="Quizzes published"
          value={t.quizzesPublished}
          href="/dashboard/reports/quizzes"
          hint="All subjects. Open to see each subject, quiz and student score."
        />
        <Stat icon={Target} label="Practice sessions (30 days)" value={t.practiceSessions30d} hint="Past-question practice by students" />
      </div>

      {data.classes.length === 0 ? (
        <p className="ep-card mt-6 p-6 text-muted-foreground">No classes yet. Add classes and students to see reports.</p>
      ) : (
        <div className="ep-stagger mt-6 grid gap-6 xl:grid-cols-2">
          {data.classes.map((c) => (
            <ClassCard key={c.classId} c={c} />
          ))}
        </div>
      )}

      <p className="mt-6 text-xs text-muted-foreground">
        Aggregate bands ({data.bands.map((b) => b.label).join(", ")}) are EduPulse groupings to compare classes, not official WAEC categories. Lower
        aggregates are better. Updated {new Date(data.generatedAt).toLocaleString()}.
      </p>
    </div>
  );
}
