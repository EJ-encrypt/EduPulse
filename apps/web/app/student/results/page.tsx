"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { BookOpenCheck, ChevronRight, ClipboardList, Filter, SearchX } from "lucide-react";

import { getStudentResults } from "@/services/students.service";
import { getPracticeHistory, type PracticeHistoryItem } from "@/services/practice.service";
import { PageLoader } from "@/components/ui/page-loader";
import { ScoreRing } from "@/components/ui/score-ring";
import { CountUp } from "@/components/ui/count-up";
import { cn } from "@/lib/utils";
import { errorMessage } from "@/lib/errors";

interface QuizAttemptResult {
  id: string;
  score: number | null;
  totalMarks: number;
  submittedAt: string;
  quiz: {
    title: string;
    subject: { id: string; name: string };
    questions?: { topic: { id: string; name: string } | null }[];
  };
}

type View = "quizzes" | "practice";

/** One row in the history list, from either source. */
interface HistoryRow {
  id: string;
  title: string;
  topics: string[];
  score: number;
  total: number;
  percent: number;
  date: string;
  href: string;
}

const ALL_TOPICS = "__all__";

function percentOf(score: number, total: number) {
  return total > 0 ? Math.round((score / total) * 100) : 0;
}

function average(values: number[]) {
  return values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : 0;
}

export default function StudentResultsPage() {
  const [quizResults, setQuizResults] = useState<QuizAttemptResult[]>([]);
  const [practice, setPractice] = useState<PracticeHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [view, setView] = useState<View>(() =>
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("view") === "practice"
      ? "practice"
      : "quizzes",
  );
  const [subjectId, setSubjectId] = useState("");
  const [topic, setTopic] = useState("");

  useEffect(() => {
    Promise.all([getStudentResults(), getPracticeHistory()])
      .then(([quizzes, sessions]) => {
        setQuizResults(quizzes);
        setPractice(sessions);
      })
      .catch((err) => setError(errorMessage(err, "Failed to load your results.")))
      .finally(() => setLoading(false));
  }, []);

  // Normalise both sources into one shape.
  const rows = useMemo(() => {
    const quizRows = quizResults.map((a) => {
      const topics = Array.from(
        new Set((a.quiz.questions ?? []).map((q) => q.topic?.name).filter((n): n is string => Boolean(n))),
      ).sort();
      const score = a.score ?? 0;
      return {
        subject: a.quiz.subject,
        row: {
          id: a.id,
          title: a.quiz.title,
          topics,
          score,
          total: a.totalMarks,
          percent: percentOf(score, a.totalMarks),
          date: a.submittedAt,
          href: `/student/results/${a.id}`,
        } satisfies HistoryRow,
      };
    });
    const practiceRows = practice.map((p) => ({
      subject: p.subject,
      row: {
        id: p.id,
        title: p.topic ? `${p.topic} practice` : "Mixed-topic practice",
        topics: p.topic ? [p.topic] : [],
        score: p.score,
        total: p.totalQuestions,
        percent: p.percentage,
        date: p.submittedAt,
        href: `/student/practice/${p.id}`,
      } satisfies HistoryRow,
    }));
    return { quizzes: quizRows, practice: practiceRows };
  }, [quizResults, practice]);

  const current = rows[view];

  const subjects = useMemo(() => {
    const map = new Map<string, { id: string; name: string; count: number }>();
    for (const r of current) {
      const entry = map.get(r.subject.id) ?? { ...r.subject, count: 0 };
      entry.count += 1;
      map.set(r.subject.id, entry);
    }
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [current]);

  const topics = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of current) {
      if (r.subject.id !== subjectId) continue;
      for (const t of r.row.topics) counts.set(t, (counts.get(t) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [current, subjectId]);

  const history = useMemo(() => {
    if (!subjectId || !topic) return [];
    return current
      .filter((r) => r.subject.id === subjectId)
      .filter((r) => topic === ALL_TOPICS || r.row.topics.includes(topic))
      .map((r) => r.row)
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [current, subjectId, topic]);

  function switchView(next: View) {
    setView(next);
    setSubjectId("");
    setTopic("");
  }

  if (loading) return <PageLoader label="Loading your results…" />;
  if (error) return <p className="text-destructive">{error}</p>;

  const quizPercents = rows.quizzes.map((r) => r.row.percent);
  const practicePercents = rows.practice.map((r) => r.row.percent);
  const selectedSubject = subjects.find((s) => s.id === subjectId);

  return (
    <div className="mx-auto max-w-5xl">
      <h1 className="text-3xl font-bold tracking-tight">Results</h1>
      <p className="mt-1 text-muted-foreground">
        Choose quizzes or practice, then pick a subject and topic to see your history.
      </p>

      {/* Source cards */}
      <div className="ep-stagger mt-6 grid gap-4 sm:grid-cols-2">
        <SourceCard
          active={view === "quizzes"}
          onClick={() => switchView("quizzes")}
          icon={ClipboardList}
          title="Quizzes"
          subtitle="Set by your teachers"
          count={rows.quizzes.length}
          countLabel={rows.quizzes.length === 1 ? "quiz taken" : "quizzes taken"}
          avg={average(quizPercents)}
          best={quizPercents.length ? Math.max(...quizPercents) : 0}
        />
        <SourceCard
          active={view === "practice"}
          onClick={() => switchView("practice")}
          icon={BookOpenCheck}
          title="Practice"
          subtitle="Past BECE questions"
          count={rows.practice.length}
          countLabel={rows.practice.length === 1 ? "session finished" : "sessions finished"}
          avg={average(practicePercents)}
          best={practicePercents.length ? Math.max(...practicePercents) : 0}
        />
      </div>

      {/* Filters */}
      <section className="ep-card mt-6 p-5">
        <p className="flex items-center gap-2 text-sm font-medium">
          <Filter className="h-4 w-4 text-brand" />
          {view === "quizzes" ? "Quiz history" : "Practice history"}
        </p>

        {current.length === 0 ? (
          <EmptyState
            title={view === "quizzes" ? "No quizzes yet" : "No practice yet"}
            text={
              view === "quizzes"
                ? "When you finish a quiz from your teacher, it will show up here."
                : "Finish a practice session and your scores will show up here."
            }
            action={
              view === "quizzes"
                ? { href: "/student/quizzes", label: "See available quizzes" }
                : { href: "/student/practice", label: "Start practising" }
            }
          />
        ) : (
          <>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Subject
                </span>
                <select
                  className="w-full rounded-lg border bg-card px-3 py-2.5"
                  value={subjectId}
                  onChange={(e) => {
                    setSubjectId(e.target.value);
                    setTopic("");
                  }}
                >
                  <option value="">Select a subject</option>
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.count})
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Topic
                </span>
                <select
                  className="w-full rounded-lg border bg-card px-3 py-2.5 disabled:opacity-60"
                  value={topic}
                  disabled={!subjectId}
                  onChange={(e) => setTopic(e.target.value)}
                >
                  <option value="">{subjectId ? "Select a topic" : "Select a subject first"}</option>
                  {subjectId && <option value={ALL_TOPICS}>All topics in {selectedSubject?.name}</option>}
                  {topics.map((t) => (
                    <option key={t.name} value={t.name}>
                      {t.name} ({t.count})
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {!subjectId || !topic ? (
              <p className="mt-6 rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                {!subjectId ? "Select a subject to get started." : "Now pick a topic to see your history."}
              </p>
            ) : history.length === 0 ? (
              <EmptyState title="Nothing here yet" text="You have no results for this topic yet." />
            ) : (
              <>
                <TopicSummary rows={history} />
                <ul className="ep-stagger mt-4 space-y-2">
                  {history.map((r) => (
                    <li key={r.id}>
                      <Link
                        href={r.href}
                        className="group flex items-center gap-4 rounded-xl border p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md"
                      >
                        <ScoreRing percent={r.percent} size={48} stroke={5} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium">{r.title}</p>
                          <p className="mt-0.5 truncate text-xs text-muted-foreground">
                            {new Date(r.date).toLocaleDateString(undefined, {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                            })}
                            {r.topics.length > 0 && ` · ${r.topics.join(", ")}`}
                          </p>
                        </div>
                        <p className="text-sm font-semibold">
                          {r.score}/{r.total}
                        </p>
                        <ChevronRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-brand" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </>
        )}
      </section>
    </div>
  );
}

function SourceCard({
  active,
  onClick,
  icon: Icon,
  title,
  subtitle,
  count,
  countLabel,
  avg,
  best,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  subtitle: string;
  count: number;
  countLabel: string;
  avg: number;
  best: number;
}) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "relative overflow-hidden rounded-xl border p-5 text-left transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md",
        active ? "border-primary bg-card ring-2 ring-primary/20" : "bg-card hover:border-primary/40",
      )}
    >
      {active && <span className="absolute inset-x-0 top-0 h-1 bg-primary" />}
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <span
            className={cn(
              "flex h-10 w-10 items-center justify-center rounded-xl transition-colors",
              active ? "bg-primary text-primary-foreground" : "bg-brand-soft text-brand-strong",
            )}
          >
            <Icon className="h-5 w-5" />
          </span>
          <div>
            <p className="font-semibold">{title}</p>
            <p className="text-xs text-muted-foreground">{subtitle}</p>
          </div>
        </div>
        <ScoreRing percent={avg} size={52} stroke={5} />
      </div>
      <div className="mt-5 grid grid-cols-3 gap-2 text-sm">
        <Stat label={countLabel} value={count} />
        <Stat label="average" value={avg} suffix="%" />
        <Stat label="best" value={best} suffix="%" />
      </div>
    </button>
  );
}

function Stat({ label, value, suffix = "" }: { label: string; value: number; suffix?: string }) {
  return (
    <div>
      <p className="text-xl font-bold">
        <CountUp value={value} suffix={suffix} />
      </p>
      <p className="text-xs text-muted-foreground">{label}</p>
    </div>
  );
}

function TopicSummary({ rows }: { rows: HistoryRow[] }) {
  const percents = rows.map((r) => r.percent);
  // Oldest to newest, for the trend.
  const trend = [...rows].reverse().map((r) => r.percent);
  const change = trend.length > 1 ? trend[trend.length - 1] - trend[0] : 0;

  return (
    <div className="mt-6 grid gap-3 rounded-xl bg-brand-soft/50 p-4 sm:grid-cols-[repeat(3,auto)_1fr] sm:items-center sm:gap-8">
      <Stat label={rows.length === 1 ? "attempt" : "attempts"} value={rows.length} />
      <Stat label="average" value={average(percents)} suffix="%" />
      <div>
        <p className={cn("text-xl font-bold", change > 0 && "text-brand-strong", change < 0 && "text-destructive")}>
          {trend.length < 2 ? "—" : `${change > 0 ? "+" : ""}${change}%`}
        </p>
        <p className="text-xs text-muted-foreground">first → latest</p>
      </div>
      <Sparkline values={trend} />
    </div>
  );
}

function Sparkline({ values }: { values: number[] }) {
  if (values.length < 2) {
    return <p className="text-xs text-muted-foreground sm:text-right">Do this topic again to see your trend.</p>;
  }
  const w = 220;
  const h = 44;
  const step = w / (values.length - 1);
  const points = values.map((v, i) => `${i * step},${h - (v / 100) * (h - 6) - 3}`).join(" ");
  return (
    <svg viewBox={`-4 0 ${w + 8} ${h}`} className="h-11 w-full max-w-[220px] justify-self-end" aria-label="Score trend">
      <polyline
        points={points}
        fill="none"
        stroke="var(--brand)"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray="600"
        style={{ ["--ep-dash" as string]: 600, animation: "ep-pulse-line 1.2s ease-out both" }}
      />
      {values.map((v, i) => (
        <circle key={i} cx={i * step} cy={h - (v / 100) * (h - 6) - 3} r="3" fill="var(--card)" stroke="var(--brand)" strokeWidth="2" />
      ))}
    </svg>
  );
}

function EmptyState({
  title,
  text,
  action,
}: {
  title: string;
  text: string;
  action?: { href: string; label: string };
}) {
  return (
    <div className="mt-4 flex flex-col items-center rounded-lg border border-dashed px-6 py-10 text-center">
      <SearchX className="h-8 w-8 text-muted-foreground/60" />
      <p className="mt-3 font-medium">{title}</p>
      <p className="mt-1 text-sm text-muted-foreground">{text}</p>
      {action && (
        <Link href={action.href} className="ep-btn mt-4 rounded-lg px-4 py-2 text-sm font-medium">
          {action.label}
        </Link>
      )}
    </div>
  );
}
