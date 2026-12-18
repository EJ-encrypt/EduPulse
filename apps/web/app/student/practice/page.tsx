"use client";
import { errorMessage } from "@/lib/errors";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BookOpenCheck,
  Check,
  History,
  Loader2,
  Sparkles,
} from "lucide-react";

import {
  getPracticeCatalog,
  getPracticeHistory,
  startPractice,
  type PracticeHistoryItem,
  type PracticeSubject,
} from "@/services/practice.service";
import { PageLoader } from "@/components/ui/page-loader";
import { ScoreRing } from "@/components/ui/score-ring";
import { cn } from "@/lib/utils";

const QUESTION_COUNTS = [5, 10, 20];

export default function StudentPracticePage() {
  const router = useRouter();

  const [catalog, setCatalog] = useState<PracticeSubject[]>([]);
  const [recent, setRecent] = useState<PracticeHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [subjectId, setSubjectId] = useState("");
  const [topic, setTopic] = useState(""); // "" = all topics
  const [count, setCount] = useState(10);
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const [subjects, history] = await Promise.all([getPracticeCatalog(), getPracticeHistory()]);
        setCatalog(subjects);
        setRecent(history.slice(0, 4));
        // Weak Areas links here with ?subjectId=…&topic=… to preselect.
        const params = new URLSearchParams(window.location.search);
        const wanted = subjects.find((s) => s.subjectId === params.get("subjectId") && s.questionCount > 0);
        const first = wanted ?? subjects.find((s) => s.questionCount > 0);
        if (first) setSubjectId(first.subjectId);
        const wantedTopic = params.get("topic");
        if (wanted && wantedTopic && wanted.topics.some((t) => t.name === wantedTopic)) setTopic(wantedTopic);
      } catch (err) {
        setError(errorMessage(err, "Failed to load practice."));
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const available = useMemo(() => catalog.filter((s) => s.questionCount > 0), [catalog]);
  const comingSoon = useMemo(() => catalog.filter((s) => s.questionCount === 0), [catalog]);
  const subject = catalog.find((s) => s.subjectId === subjectId);
  const poolSize = topic
    ? subject?.topics.find((t) => t.name === topic)?.questionCount ?? 0
    : subject?.questionCount ?? 0;

  async function handleStart() {
    if (!subject) return;
    setStarting(true);
    setError("");
    try {
      const session = await startPractice({
        subjectId: subject.subjectId,
        topic: topic || undefined,
        count,
      });
      router.push(`/student/practice/${session.attemptId}`);
    } catch (err) {
      setError(errorMessage(err, "Could not start practice."));
      setStarting(false);
    }
  }

  if (loading) return <PageLoader label="Loading practice…" />;

  return (
    <div className="mx-auto max-w-6xl">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Practice</h1>
        <p className="mt-1 text-muted-foreground">
          Sharpen your skills topic by topic. Practice doesn&apos;t count towards your class results.
        </p>
      </div>

      {/* Practice modes */}
      <div className="ep-stagger mt-6 grid gap-4 md:grid-cols-2">
        <div className="relative overflow-hidden rounded-xl bg-ink p-6 text-ink-foreground">
          <div
            aria-hidden
            className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full opacity-40 blur-2xl"
            style={{ background: "radial-gradient(circle, var(--brand), transparent 70%)" }}
          />
          <div className="relative flex items-start gap-4">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <BookOpenCheck className="h-5 w-5" />
            </span>
            <div>
              <p className="text-lg font-semibold">Past BECE questions</p>
              <p className="mt-1 text-sm text-ink-foreground/70">
                Answer real exam-style questions, submit, then review the correct answers and explanations.
              </p>
              <p className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-brand">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-brand" />
                {available.reduce((n, s) => n + s.questionCount, 0)} questions available
              </p>
            </div>
          </div>
        </div>

        <div className="ep-card relative overflow-hidden p-6">
          <div className="flex items-start gap-4">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-strong">
              <Sparkles className="h-5 w-5" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <p className="text-lg font-semibold">AI practice quizzes</p>
                <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                  Coming soon
                </span>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                Fresh quizzes generated for the topics you find hardest, so you can keep practising
                where it matters most.
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_320px]">
        {/* Builder */}
        <section className="ep-card p-6">
          <h2 className="text-lg font-semibold">Start a past-question session</h2>

          {catalog.length === 0 ? (
            <p className="mt-4 text-sm text-muted-foreground">
              You have no subjects yet. Ask your school to add you to a class.
            </p>
          ) : (
            <>
              <Step n={1} title="Choose a subject" />
              <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
                {[...available, ...comingSoon].map((s) => {
                  const active = s.subjectId === subjectId;
                  const empty = s.questionCount === 0;
                  return (
                    <button
                      key={s.subjectId}
                      disabled={empty}
                      onClick={() => {
                        setSubjectId(s.subjectId);
                        setTopic("");
                      }}
                      className={cn(
                        "relative rounded-xl border p-4 text-left transition-all duration-200",
                        empty
                          ? "cursor-not-allowed opacity-55"
                          : "hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md",
                        active && "border-primary bg-brand-soft ring-2 ring-primary/20",
                      )}
                    >
                      {active && (
                        <span className="absolute right-3 top-3 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
                          <Check className="h-3 w-3" />
                        </span>
                      )}
                      <p className="pr-6 font-medium">{s.name}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {empty ? "No questions yet" : `${s.questionCount} questions · ${s.topics.length} topics`}
                      </p>
                    </button>
                  );
                })}
              </div>
              {available.length === 0 && (
                <p className="mt-3 text-sm text-muted-foreground">
                  Past questions haven&apos;t been added for your subjects yet. Once your school uploads them, pick a
                  subject, then a topic, and start practising.
                </p>
              )}

              {subject && (
                <>
                  <Step n={2} title="Pick a topic" />
                  <div className="mt-3 flex flex-wrap gap-2">
                    {[{ name: "", questionCount: subject.questionCount }, ...subject.topics].map((t) => (
                      <button
                        key={t.name || "all"}
                        onClick={() => setTopic(t.name)}
                        className={cn(
                          "rounded-full border px-3.5 py-1.5 text-sm transition-all duration-150 hover:border-primary/50",
                          topic === t.name
                            ? "border-primary bg-primary text-primary-foreground shadow-sm"
                            : "bg-card",
                        )}
                      >
                        {t.name || "All topics"}
                        <span className={cn("ml-1.5 text-xs", topic === t.name ? "text-white/75" : "text-muted-foreground")}>
                          {t.questionCount}
                        </span>
                      </button>
                    ))}
                  </div>

                  <Step n={3} title="How many questions?" />
                  <div className="mt-3 inline-grid grid-cols-3 gap-1 rounded-xl bg-muted p-1">
                    {QUESTION_COUNTS.map((n) => (
                      <button
                        key={n}
                        onClick={() => setCount(n)}
                        className={cn(
                          "rounded-lg px-5 py-2 text-sm font-medium transition-all",
                          count === n ? "bg-card text-foreground shadow-sm ring-1 ring-border" : "text-muted-foreground hover:text-foreground",
                        )}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                  {poolSize < count && (
                    <p className="mt-2 text-xs text-muted-foreground">
                      This selection has {poolSize} questions, so you&apos;ll get all of them.
                    </p>
                  )}

                  {error && <p className="mt-4 text-sm text-destructive">{error}</p>}

                  <div className="mt-6 flex items-center justify-between gap-4 border-t pt-5">
                    <p className="text-sm text-muted-foreground">
                      <span className="font-medium text-foreground">{subject.name}</span>
                      {" · "}
                      {topic || "All topics"} · {Math.min(count, poolSize)} questions
                    </p>
                    <button
                      onClick={handleStart}
                      disabled={starting}
                      className="ep-btn group inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-medium disabled:opacity-80"
                    >
                      {starting ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                      )}
                      Start practice
                    </button>
                  </div>
                </>
              )}
            </>
          )}
        </section>

        {/* Recent sessions */}
        <aside className="ep-card h-fit p-6">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-semibold">
              <History className="h-4 w-4 text-brand" /> Recent practice
            </h2>
            <Link href="/student/results?view=practice" className="ep-btn-outline rounded-full px-3 py-1 text-xs font-medium">
              All results
            </Link>
          </div>
          {recent.length === 0 ? (
            <p className="mt-4 text-sm text-muted-foreground">
              Your finished sessions will appear here.
            </p>
          ) : (
            <ul className="mt-4 space-y-2">
              {recent.map((r) => (
                <li key={r.id}>
                  <Link
                    href={`/student/practice/${r.id}`}
                    className="flex items-center gap-3 rounded-lg p-2 transition-colors hover:bg-brand-soft/60"
                  >
                    <ScoreRing percent={r.percentage} size={44} stroke={5} />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{r.subject.name}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {r.topic ?? "All topics"} · {r.score}/{r.totalQuestions}
                      </p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>
    </div>
  );
}

function Step({ n, title }: { n: number; title: string }) {
  return (
    <p className="mt-6 flex items-center gap-2 text-sm font-medium">
      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-brand-soft text-xs font-semibold text-brand-strong">
        {n}
      </span>
      {title}
    </p>
  );
}
