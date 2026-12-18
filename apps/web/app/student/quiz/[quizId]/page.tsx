"use client";

import { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import {
  startQuiz,
  submitQuizAttempt,
} from "@/services/students.service";

interface QuizQuestion {
  id: string;
  kind?: "OBJECTIVE" | "THEORY";
  marks?: number;
  question: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
}

interface QuizData {
  id: string;
  title: string;
  description: string | null;
  type: "PRACTICE" | "TEST";
  durationMinutes: number | null;
  totalMarks: number;
  className: string;
  subjectName: string;
  questions: QuizQuestion[];
}

interface StartQuizResponse {
  attemptId: string;
  startedAt: string;
  expiresAt: string | null;
  quiz: QuizData;
}

const ANSWER_OPTIONS: {
  value: 1 | 2 | 3 | 4;
  letter: "A" | "B" | "C" | "D";
  optionKey: "optionA" | "optionB" | "optionC" | "optionD";
}[] = [
  { value: 1, letter: "A", optionKey: "optionA" },
  { value: 2, letter: "B", optionKey: "optionB" },
  { value: 3, letter: "C", optionKey: "optionC" },
  { value: 4, letter: "D", optionKey: "optionD" },
];

function formatRemaining(ms: number) {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;

  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

type Phase =
  | "starting"
  | "start-error"
  | "active"
  | "submitting"
  | "submit-error";

export default function TakeQuizPage() {
  const params = useParams();
  const router = useRouter();

  const quizId = params?.quizId as string;

  const hasStartedRef = useRef(false);
  const hasAutoSubmittedRef = useRef(false);

  const [phase, setPhase] = useState<Phase>("starting");
  const [startError, setStartError] = useState("");
  const [submitError, setSubmitError] = useState("");

  const [attempt, setAttempt] =
    useState<StartQuizResponse | null>(null);

  const [answers, setAnswers] =
    useState<Record<string, 1 | 2 | 3 | 4>>({});
  // Written answers to theory questions, by question id.
  const [texts, setTexts] = useState<Record<string, string>>({});

  const [currentIndex, setCurrentIndex] = useState(0);
  const [showConfirm, setShowConfirm] = useState(false);

  const [nowMs, setNowMs] = useState(() => Date.now());

  // Start the attempt exactly once per page visit.
  useEffect(() => {
    if (hasStartedRef.current) {
      return;
    }

    hasStartedRef.current = true;

    async function start() {
      try {
        const data = await startQuiz(quizId);
        setAttempt(data);
        setPhase("active");
      } catch (err: any) {
        setStartError(
          err.response?.data?.message ||
            "This quiz couldn't be started.",
        );
        setPhase("start-error");
      }
    }

    start();
  }, [quizId]);

  const expiresAtMs =
    attempt?.expiresAt
      ? new Date(attempt.expiresAt).getTime()
      : null;

  const remainingMs =
    expiresAtMs !== null ? expiresAtMs - nowMs : null;

  const timeIsUp =
    remainingMs !== null && remainingMs <= 0;

  // Tick once per second while the attempt is active and timed, purely
  // to drive the displayed countdown. The authoritative deadline is
  // always expiresAt from the server, never a client-side count started
  // from durationMinutes.
  useEffect(() => {
    if (phase !== "active" || expiresAtMs === null) {
      return;
    }

    const interval = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);

    return () => clearInterval(interval);
  }, [phase, expiresAtMs]);

  async function performSubmit(auto: boolean) {
    if (!attempt) {
      return;
    }

    setShowConfirm(false);
    setPhase("submitting");
    setSubmitError("");

    const answerList = [
      ...Object.entries(answers).map(([questionId, selectedAnswer]) => ({
        questionId,
        selectedAnswer,
      })),
      ...Object.entries(texts)
        .filter(([, text]) => text.trim())
        .map(([questionId, text]) => ({ questionId, textAnswer: text })),
    ];

    try {
      await submitQuizAttempt(attempt.attemptId, {
        answers: answerList,
        autoSubmit: auto,
      });

      router.push(`/student/results/${attempt.attemptId}`);
    } catch (err: any) {
      setSubmitError(
        err.response?.data?.message ||
          "Failed to submit your quiz.",
      );
      setPhase("submit-error");
    }
  }

  // Auto-submit exactly once, the moment the server deadline passes.
  useEffect(() => {
    if (phase !== "active") {
      return;
    }

    if (!timeIsUp) {
      return;
    }

    if (hasAutoSubmittedRef.current) {
      return;
    }

    hasAutoSubmittedRef.current = true;
    performSubmit(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, timeIsUp]);

  if (phase === "starting") {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <p className="text-muted-foreground">
          Starting quiz...
        </p>
      </main>
    );
  }

  if (phase === "start-error") {
    return (
      <main className="flex min-h-screen items-center justify-center p-6">
        <div className="w-full max-w-md ep-card p-6 text-center">
          <h1 className="text-lg font-semibold">
            This quiz couldn&apos;t be started
          </h1>

          <p className="mt-2 text-sm text-muted-foreground">
            {startError}
          </p>

          <Link
            href="/student/quizzes"
            className="mt-5 ep-back">
            <ArrowLeft className="h-4 w-4" /> Back to quizzes
          </Link>
        </div>
      </main>
    );
  }

  if (phase === "submit-error") {
    return (
      <main className="flex min-h-screen items-center justify-center p-6">
        <div className="w-full max-w-md ep-card p-6 text-center">
          <h1 className="text-lg font-semibold">
            We couldn&apos;t submit your quiz
          </h1>

          <p className="mt-2 text-sm text-muted-foreground">
            {submitError}
          </p>

          <Link
            href="/student/quizzes"
            className="mt-5 ep-back">
            <ArrowLeft className="h-4 w-4" /> Back to quizzes
          </Link>
        </div>
      </main>
    );
  }

  if (!attempt) {
    return null;
  }

  const { quiz } = attempt;
  const questions = quiz.questions;
  const totalQuestions = questions.length;
  const currentQuestion = questions[currentIndex];

  const isReadOnly =
    phase !== "active" || timeIsUp;

  const isLastQuestion =
    currentIndex === totalQuestions - 1;

  function selectAnswer(value: 1 | 2 | 3 | 4) {
    if (isReadOnly || !currentQuestion) {
      return;
    }

    setAnswers((prev) => ({
      ...prev,
      [currentQuestion.id]: value,
    }));
  }

  return (
    <main className="min-h-screen bg-muted/50 p-6">
      <div className="mx-auto max-w-3xl">

        {/* Header */}
        <div className="ep-card p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold">
                {quiz.title}
              </h1>

              <p className="mt-1 text-sm text-muted-foreground">
                {quiz.className} • {quiz.subjectName}
              </p>

              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                <span className="rounded-full bg-muted px-2 py-0.5">
                  {quiz.type === "TEST" ? "Test" : "Practice"}
                </span>

                <span>
                  {quiz.totalMarks} marks
                </span>

                <span>
                  {totalQuestions} question
                  {totalQuestions === 1 ? "" : "s"}
                </span>
              </div>
            </div>

            <div className="shrink-0 text-right">
              <p className="text-sm text-muted-foreground">
                Time Remaining
              </p>

              <p
                className={`mt-1 font-mono text-3xl font-bold ${
                  remainingMs !== null && remainingMs < 60000
                    ? "text-destructive"
                    : ""
                }`}
              >
                {remainingMs !== null
                  ? formatRemaining(remainingMs)
                  : "No limit"}
              </p>
            </div>
          </div>
        </div>

        {phase === "submitting" && (
          <p className="mt-4 text-center text-sm text-muted-foreground">
            {timeIsUp
              ? "Time's up — submitting your quiz..."
              : "Submitting your quiz..."}
          </p>
        )}

        {/* Question navigator */}
        <div className="mt-6 flex flex-wrap gap-2">
          {questions.map((question, index) => {
            const isAnswered =
              answers[question.id] !== undefined ||
              Boolean(texts[question.id]?.trim());

            const isCurrent = index === currentIndex;

            return (
              <button
                key={question.id}
                onClick={() => setCurrentIndex(index)}
                className={`h-8 w-8 rounded-md text-sm font-medium ${
                  isCurrent
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : isAnswered
                      ? "bg-brand-soft text-brand-strong"
                      : "border bg-card text-muted-foreground"
                }`}
              >
                {index + 1}
              </button>
            );
          })}
        </div>

        {/* Question */}
        {currentQuestion && (
          <div className="mt-6 ep-card p-6">
            <p className="text-sm text-muted-foreground">
              Question {currentIndex + 1} of {totalQuestions}
            </p>

            <p className="mt-2 text-lg font-medium">
              {currentQuestion.question}
            </p>

            {currentQuestion.kind === "THEORY" ? (
              <div className="mt-5">
                <textarea
                  value={texts[currentQuestion.id] ?? ""}
                  disabled={isReadOnly}
                  onChange={(e) =>
                    setTexts((prev) => ({ ...prev, [currentQuestion.id]: e.target.value }))
                  }
                  rows={9}
                  placeholder="Write your answer here…"
                  className="w-full rounded-xl border bg-card p-4 text-sm leading-relaxed focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:opacity-70"
                />
                <p className="mt-2 text-xs text-muted-foreground">
                  Theory question{currentQuestion.marks ? ` · ${currentQuestion.marks} marks` : ""} · your teacher will
                  mark this answer.
                </p>
              </div>
            ) : (
            <div className="mt-5 space-y-3">
              {ANSWER_OPTIONS.map((option) => {
                const isSelected =
                  answers[currentQuestion.id] === option.value;

                return (
                  <label
                    key={option.value}
                    className={`flex cursor-pointer items-center gap-3 rounded-md border p-3 text-sm ${
                      isSelected
                        ? "border-primary bg-muted/50"
                        : "hover:bg-muted"
                    } ${isReadOnly ? "cursor-not-allowed opacity-70" : ""}`}
                  >
                    <input
                      type="radio"
                      name={`question-${currentQuestion.id}`}
                      checked={isSelected}
                      disabled={isReadOnly}
                      onChange={() => selectAnswer(option.value)}
                    />

                    <span className="font-medium">
                      {option.letter}
                    </span>

                    <span>
                      {currentQuestion[option.optionKey]}
                    </span>
                  </label>
                );
              })}
            </div>
            )}
          </div>
        )}

        {/* Navigation */}
        <div className="mt-6 flex items-center justify-between">
          <button
            onClick={() =>
              setCurrentIndex((prev) => Math.max(0, prev - 1))
            }
            disabled={currentIndex === 0 || isReadOnly}
            className="ep-btn-outline rounded-lg px-4 py-2 font-medium text-sm disabled:opacity-50"
          >
            Previous
          </button>

          {isLastQuestion ? (
            <button
              onClick={() => setShowConfirm(true)}
              disabled={isReadOnly}
              className="ep-btn rounded-lg px-5 py-2 font-medium text-sm disabled:opacity-50"
            >
              Submit Quiz
            </button>
          ) : (
            <button
              onClick={() =>
                setCurrentIndex((prev) =>
                  Math.min(totalQuestions - 1, prev + 1),
                )
              }
              disabled={isReadOnly}
              className="ep-btn rounded-lg px-5 py-2 font-medium text-sm disabled:opacity-50"
            >
              Next
            </button>
          )}
        </div>

      </div>

      {/* Submit confirmation */}
      {showConfirm && (
        <div
          className="fixed inset-0 flex items-center justify-center bg-ink/50 p-4 backdrop-blur-sm animate-in fade-in"
          onClick={() => setShowConfirm(false)}
        >
          <div
            className="w-full max-w-md rounded-xl bg-card p-6 shadow-xl ep-fade-up"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-semibold">
              Submit this quiz?
            </h3>

            <p className="mt-2 text-sm text-muted-foreground">
              You won&apos;t be able to change your answers
              afterward.
            </p>

            <p className="mt-2 text-sm text-muted-foreground">
              {Object.keys(answers).length + Object.values(texts).filter((t) => t.trim()).length} of {totalQuestions}{" "}
              question{totalQuestions === 1 ? "" : "s"} answered.
            </p>

            <div className="mt-5 flex gap-3">
              <button
                onClick={() => performSubmit(false)}
                className="ep-btn rounded-lg px-5 py-2 font-medium text-sm"
              >
                Submit Quiz
              </button>

              <button
                onClick={() => setShowConfirm(false)}
                className="ep-btn-outline rounded-lg px-4 py-2 font-medium text-sm"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
