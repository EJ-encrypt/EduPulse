"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Flag,
  Lightbulb,
  Loader2,
  RotateCcw,
  XCircle,
} from "lucide-react";

import {
  answerPractice,
  finishPractice,
  getPracticeReview,
  startPractice,
  type PracticeReview,
  type PracticeReviewQuestion,
} from "@/services/practice.service";
import { PageLoader } from "@/components/ui/page-loader";
import { ScoreRing } from "@/components/ui/score-ring";
import { CountUp } from "@/components/ui/count-up";
import { cn } from "@/lib/utils";
import { useApp } from "@/components/providers/app-providers";

const LETTERS = ["A", "B", "C", "D"];

export default function PracticeSessionPage() {
  const params = useParams();
  const router = useRouter();
  const attemptId = params?.attemptId as string;
  const { preferences } = useApp();

  const [session, setSession] = useState<PracticeReview | null>(null);
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [answering, setAnswering] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [restarting, setRestarting] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const data = await getPracticeReview(attemptId);
        setSession(data);
        // Resume at the first unanswered question.
        const next = data.questions.findIndex((q) => q.selected === null);
        setIndex(next === -1 ? Math.max(0, data.questions.length - 1) : next);
      } catch (err: any) {
        setError(err.response?.data?.message || "Failed to load this practice session.");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [attemptId]);

  const question = session?.questions[index];
  const answeredCount = session?.questions.filter((q) => q.selected !== null).length ?? 0;
  const correctCount = session?.questions.filter((q) => q.correct).length ?? 0;
  const isLast = session ? index === session.questions.length - 1 : false;

  const choose = useCallback(
    async (option: number) => {
      if (!session || !question || question.selected !== null || answering) return;
      setAnswering(true);
      try {
        const feedback = await answerPractice(session.attemptId, question.id, option);
        setSession((prev) =>
          prev && {
            ...prev,
            score: prev.score + (feedback.correct ? 1 : 0),
            questions: prev.questions.map((q) =>
              q.id === question.id
                ? {
                    ...q,
                    selected: feedback.selected,
                    correct: feedback.correct,
                    correctAnswer: feedback.correctAnswer,
                    explanation: feedback.explanation,
                  }
                : q,
            ),
          },
        );
      } catch (err: any) {
        setError(err.response?.data?.message || "Could not save your answer.");
      } finally {
        setAnswering(false);
      }
    },
    [session, question, answering],
  );

  const finish = useCallback(async () => {
    if (!session) return;
    setFinishing(true);
    try {
      setSession(await finishPractice(session.attemptId));
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err: any) {
      setError(err.response?.data?.message || "Could not finish the session.");
    } finally {
      setFinishing(false);
    }
  }, [session]);

  const next = useCallback(() => {
    if (!session) return;
    if (isLast) finish();
    else setIndex((i) => i + 1);
  }, [session, isLast, finish]);

  // Keyboard: A–D or 1–4 to answer, Enter or → for the next question.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (!question || session?.submittedAt) return;
      const key = e.key.toUpperCase();
      const pick = LETTERS.indexOf(key) !== -1 ? LETTERS.indexOf(key) + 1 : Number(key);
      if (question.selected === null && pick >= 1 && pick <= 4) {
        e.preventDefault();
        choose(pick);
      } else if (question.selected !== null && (e.key === "Enter" || e.key === "ArrowRight")) {
        e.preventDefault();
        next();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [question, session?.submittedAt, choose, next]);

  async function practiseAgain() {
    if (!session?.subject) return;
    setRestarting(true);
    try {
      const fresh = await startPractice({
        subjectId: session.subject.id,
        topic: session.topic ?? undefined,
        count: session.totalQuestions,
      });
      router.push(`/student/practice/${fresh.attemptId}`);
    } catch (err: any) {
      setError(err.response?.data?.message || "Could not start a new session.");
      setRestarting(false);
    }
  }

  if (loading) return <PageLoader label="Loading your practice…" />;
  if (error && !session) return <p className="text-destructive">{error}</p>;
  if (!session || !question) return null;

  // ── Summary ────────────────────────────────────────────────────────────
  if (session.submittedAt) {
    const percent = session.totalQuestions ? Math.round((session.score / session.totalQuestions) * 100) : 0;
    const message =
      percent >= 80
        ? "Excellent work! You really know this topic."
        : percent >= 60
          ? "Good job. A little more practice and you'll have it."
          : percent >= 40
            ? "You're getting there. Read the explanations below, then try again."
            : "This topic needs more work. Go through the explanations and practise again.";

    return (
      <div className="mx-auto max-w-3xl">
        <BackLink />
        <div className="ep-card mt-4 overflow-hidden">
          <div className="flex flex-col items-center gap-6 bg-gradient-to-b from-brand-soft to-card px-6 py-10 text-center sm:flex-row sm:text-left">
            <ScoreRing percent={percent} size={120} stroke={10} label={<span className="text-2xl font-bold"><CountUp value={percent} suffix="%" /></span>} />
            <div>
              <p className="text-sm font-medium text-brand-strong">
                {session.subject?.name} · {session.topic ?? "All topics"}
              </p>
              <h1 className="mt-1 text-2xl font-bold">
                {session.score} of {session.totalQuestions} correct
              </h1>
              <p className="mt-2 text-muted-foreground">{message}</p>
              <div className="mt-5 flex flex-wrap justify-center gap-3 sm:justify-start">
                <button
                  onClick={practiseAgain}
                  disabled={restarting}
                  className="ep-btn inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium"
                >
                  {restarting ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />}
                  Practise again
                </button>
                <Link
                  href="/student/practice"
                  className="inline-flex items-center gap-2 rounded-lg border bg-card px-4 py-2 text-sm font-medium transition-colors hover:bg-muted"
                >
                  Choose another topic
                </Link>
              </div>
            </div>
          </div>
        </div>

        <h2 className="mt-8 text-lg font-semibold">Review your answers</h2>
        <ol className="ep-stagger mt-3 space-y-3">
          {session.questions.map((q, i) => (
            <ReviewItem key={q.id} q={q} n={i + 1} />
          ))}
        </ol>
      </div>
    );
  }

  // ── Question view ──────────────────────────────────────────────────────
  const answered = question.selected !== null;
  const progress = ((index + (answered ? 1 : 0)) / session.questions.length) * 100;

  return (
    <div className="mx-auto max-w-3xl">
      <div className="flex items-center justify-between">
        <BackLink />
        <p className="text-sm text-muted-foreground">
          <span className="font-semibold text-brand">{correctCount}</span> correct of {answeredCount} answered
        </p>
      </div>

      <div className="mt-4">
        <div className="flex items-center justify-between text-sm">
          <p className="font-medium">
            {session.subject?.name} · {session.topic ?? "All topics"}
          </p>
          <p className="text-muted-foreground">
            Question {index + 1} of {session.questions.length}
          </p>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary transition-[width] duration-500 ease-out"
            style={{ width: `${progress}%` }}
          />
        </div>
        {/* Dots: green = right, red = wrong, outline = current */}
        <div className="mt-3 flex flex-wrap gap-1.5">
          {session.questions.map((q, i) => (
            <button
              key={q.id}
              onClick={() => setIndex(i)}
              aria-label={`Question ${i + 1}`}
              className={cn(
                "h-2.5 w-2.5 rounded-full transition-all",
                q.correct === true && "bg-primary",
                q.correct === false && "bg-destructive",
                q.selected === null && "bg-muted-foreground/25",
                i === index && "ring-2 ring-primary ring-offset-2 ring-offset-background",
              )}
            />
          ))}
        </div>
      </div>

      <div key={question.id} className="ep-card ep-fade-up mt-6 p-6 sm:p-8">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-full bg-brand-soft px-2.5 py-0.5 font-medium text-brand-strong">{question.topic}</span>
          {question.year ? (
            <span className="rounded-full bg-muted px-2.5 py-0.5 font-medium text-muted-foreground">
              BECE {question.year}
              {question.number ? ` · Q${question.number}` : ""}
            </span>
          ) : question.isSample ? (
            <span className="rounded-full bg-muted px-2.5 py-0.5 font-medium text-muted-foreground">BECE-style question</span>
          ) : null}
        </div>

        <h2 className="mt-4 text-xl font-semibold leading-relaxed">{question.question}</h2>

        <div className="mt-6 grid gap-3">
          {question.options.map((option, i) => {
            const value = i + 1;
            const isCorrect = answered && question.correctAnswer === value;
            const isWrongPick = answered && question.selected === value && !question.correct;
            return (
              <button
                key={value}
                onClick={() => choose(value)}
                disabled={answered || answering}
                className={cn(
                  "group flex items-center gap-4 rounded-xl border-2 p-4 text-left transition-all duration-200",
                  !answered && "hover:-translate-y-0.5 hover:border-primary/50 hover:bg-brand-soft/40 hover:shadow-sm",
                  isCorrect && "border-primary bg-brand-soft",
                  isWrongPick && "border-destructive bg-destructive/5",
                  answered && !isCorrect && !isWrongPick && "opacity-60",
                )}
                style={isWrongPick ? { animation: "ep-shake 0.45s both" } : undefined}
              >
                <span
                  className={cn(
                    "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border text-sm font-semibold transition-colors",
                    !answered && "group-hover:border-primary group-hover:text-brand",
                    isCorrect && "border-primary bg-primary text-primary-foreground",
                    isWrongPick && "border-destructive bg-destructive text-white",
                  )}
                >
                  {isCorrect ? <CheckCircle2 className="h-5 w-5" /> : isWrongPick ? <XCircle className="h-5 w-5" /> : LETTERS[i]}
                </span>
                <span className="flex-1">{option}</span>
              </button>
            );
          })}
        </div>

        {answered && (
          <div
            className={cn(
              "ep-fade-up mt-6 rounded-xl border p-4",
              question.correct ? "border-primary/30 bg-brand-soft/60" : "border-amber-500/40 bg-amber-500/10",
            )}
          >
            <p className={cn("font-semibold", question.correct ? "text-brand-strong" : "text-amber-700 dark:text-amber-300")}>
              {question.correct ? "Correct!" : `Not quite. The answer is ${LETTERS[(question.correctAnswer ?? 1) - 1]}.`}
            </p>
            {question.explanation && (
              <p className="mt-1.5 flex gap-2 text-sm text-foreground/80">
                <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                {question.explanation}
              </p>
            )}
          </div>
        )}

        {error && <p className="mt-4 text-sm text-destructive">{error}</p>}

        <div className="mt-6 flex items-center justify-between gap-3 border-t pt-5">
          <button
            onClick={() => setIndex((i) => Math.max(0, i - 1))}
            disabled={index === 0}
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:invisible"
          >
            <ArrowLeft className="h-4 w-4" /> Previous
          </button>

          <span className="hidden text-xs text-muted-foreground sm:block">
            {preferences.showTips && (answered ? "Press Enter to continue" : "Tip: press A, B, C or D to answer")}
          </span>

          {answered ? (
            <button
              onClick={next}
              disabled={finishing}
              className="ep-btn group inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium"
            >
              {finishing ? <Loader2 className="h-4 w-4 animate-spin" /> : isLast ? <Flag className="h-4 w-4" /> : null}
              {isLast ? "See my score" : "Next question"}
              {!isLast && <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />}
            </button>
          ) : (
            <button
              onClick={() => (isLast ? finish() : setIndex((i) => i + 1))}
              className="rounded-lg px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              {isLast ? "Finish now" : "Skip"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function BackLink() {
  return (
    <Link
      href="/student/practice"
      className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
    >
      <ArrowLeft className="h-4 w-4" /> Practice
    </Link>
  );
}

function ReviewItem({ q, n }: { q: PracticeReviewQuestion; n: number }) {
  const status = q.selected === null ? "skipped" : q.correct ? "right" : "wrong";
  return (
    <li className="ep-card p-5">
      <div className="flex items-start gap-3">
        <span
          className={cn(
            "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
            status === "right" && "bg-primary text-primary-foreground",
            status === "wrong" && "bg-destructive text-white",
            status === "skipped" && "bg-muted text-muted-foreground",
          )}
        >
          {n}
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-medium">{q.question}</p>
          <div className="mt-2 space-y-1 text-sm">
            {q.selected !== null && !q.correct && (
              <p className="text-destructive">
                Your answer: {LETTERS[q.selected - 1]}. {q.options[q.selected - 1]}
              </p>
            )}
            {q.correctAnswer !== null && (
              <p className="text-brand-strong">
                {q.correct ? "Your answer: " : "Correct answer: "}
                {LETTERS[q.correctAnswer - 1]}. {q.options[q.correctAnswer - 1]}
              </p>
            )}
            {q.selected === null && <p className="text-muted-foreground">Skipped</p>}
            {q.explanation && <p className="text-muted-foreground">{q.explanation}</p>}
          </div>
        </div>
      </div>
    </li>
  );
}
