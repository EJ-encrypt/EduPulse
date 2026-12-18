"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowRight, CheckCircle2, CircleDashed, TrendingUp } from "lucide-react";

import { getWeakAreas, type TopicStatus, type WeakAreas } from "@/services/insights.service";
import { getPracticeCatalog, type PracticeSubject } from "@/services/practice.service";
import { PageLoader } from "@/components/ui/page-loader";
import { CountUp } from "@/components/ui/count-up";
import { cn } from "@/lib/utils";

const STATUS: Record<TopicStatus, { label: string; tone: string; bar: string }> = {
  weak: { label: "Needs work", tone: "bg-destructive/10 text-destructive", bar: "bg-destructive" },
  developing: { label: "Getting there", tone: "bg-amber-500/15 text-amber-700 dark:text-amber-300", bar: "bg-amber-500" },
  strong: { label: "Strong", tone: "bg-brand-soft text-brand-strong", bar: "bg-primary" },
  not_enough_data: { label: "Not enough answers yet", tone: "bg-muted text-muted-foreground", bar: "bg-muted-foreground/40" },
};

export default function WeakAreasPage() {
  const [data, setData] = useState<WeakAreas | null>(null);
  const [catalog, setCatalog] = useState<PracticeSubject[]>([]);
  const [subject, setSubject] = useState("all");
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([getWeakAreas(), getPracticeCatalog().catch(() => [])])
      .then(([w, c]) => {
        setData(w);
        setCatalog(c);
      })
      .catch((err) => setError(err.response?.data?.message || "Failed to load your weak areas."));
  }, []);

  const subjects = useMemo(
    () => [...new Set((data?.topics ?? []).map((t) => t.subject))].sort(),
    [data],
  );
  const topics = (data?.topics ?? []).filter((t) => subject === "all" || t.subject === subject);

  /** True when Practice has questions for this subject + topic. */
  const canPractise = (subjectId: string, topic: string) =>
    catalog.some((s) => s.subjectId === subjectId && s.topics.some((t) => t.name === topic));

  if (error) return <p className="text-destructive">{error}</p>;
  if (!data) return <PageLoader label="Finding your weak areas…" />;

  return (
    <div className="mx-auto max-w-5xl">
      <h1 className="text-3xl font-bold tracking-tight">Weak areas</h1>
      <p className="mt-1 text-muted-foreground">
        Topics ranked by how often you answer correctly, from your quizzes and practice together.
      </p>

      <div className="ep-stagger mt-6 grid gap-4 sm:grid-cols-3">
        <Summary icon={AlertTriangle} tone="text-destructive" label="Need work" value={data.summary.weak} />
        <Summary icon={TrendingUp} tone="text-amber-500" label="Getting there" value={data.summary.developing} />
        <Summary icon={CheckCircle2} tone="text-brand" label="Strong" value={data.summary.strong} />
      </div>

      {data.topics.length === 0 ? (
        <div className="ep-card mt-6 flex flex-col items-center px-6 py-12 text-center">
          <CircleDashed className="h-10 w-10 text-muted-foreground/50" />
          <p className="mt-3 font-semibold">Nothing to show yet</p>
          <p className="mt-1 max-w-md text-sm text-muted-foreground">
            Take quizzes or practise past questions, and EduPulse will show which topics need the most attention.
          </p>
          <Link href="/student/practice" className="ep-btn mt-4 rounded-lg px-4 py-2 text-sm font-medium">
            Start practising
          </Link>
        </div>
      ) : (
        <section className="ep-card mt-6 p-6">
          <div className="flex flex-wrap gap-2">
            {["all", ...subjects].map((s) => (
              <button
                key={s}
                onClick={() => setSubject(s)}
                className={cn(
                  "rounded-full border px-3.5 py-1.5 text-sm transition-colors hover:border-primary/50",
                  subject === s ? "border-primary bg-primary text-primary-foreground" : "bg-card",
                )}
              >
                {s === "all" ? "All subjects" : s}
              </button>
            ))}
          </div>

          <ul className="ep-stagger mt-5 space-y-3">
            {topics.map((t) => {
              const status = STATUS[t.status];
              return (
                <li key={`${t.subjectId}:${t.topic}`} className="rounded-xl border p-4 transition-colors hover:border-primary/30">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-medium">{t.topic}</p>
                      <p className="text-xs text-muted-foreground">
                        {t.subject} · {t.answered} answered
                        {t.quizAccuracy !== null && ` · quizzes ${t.quizAccuracy}%`}
                        {t.practiceAccuracy !== null && ` · practice ${t.practiceAccuracy}%`}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium", status.tone)}>{status.label}</span>
                      <span className="w-12 text-right text-lg font-bold">{t.accuracy}%</span>
                    </div>
                  </div>
                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted">
                    <div
                      className={cn("h-full rounded-full transition-[width] duration-700 ease-out", status.bar)}
                      style={{ width: `${Math.max(2, t.accuracy)}%` }}
                    />
                  </div>
                  {t.status !== "strong" && canPractise(t.subjectId, t.topic) && (
                    <Link
                      href={`/student/practice?subjectId=${t.subjectId}&topic=${encodeURIComponent(t.topic)}`}
                      className="ep-btn-outline group mt-3 inline-flex items-center gap-1 rounded-full px-4 py-1.5 text-sm font-medium"
                    >
                      Practise {t.topic}
                      <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
          <p className="mt-4 text-xs text-muted-foreground">
            A topic is rated once you have answered at least {data.minAnswers} questions on it.
          </p>
        </section>
      )}
    </div>
  );
}

function Summary({
  icon: Icon,
  tone,
  label,
  value,
}: {
  icon: React.ComponentType<{ className?: string }>;
  tone: string;
  label: string;
  value: number;
}) {
  return (
    <div className="ep-card flex items-center gap-4 p-5">
      <Icon className={cn("h-6 w-6", tone)} />
      <div>
        <p className="text-2xl font-bold">
          <CountUp value={value} />
        </p>
        <p className="text-sm text-muted-foreground">{label} topics</p>
      </div>
    </div>
  );
}
