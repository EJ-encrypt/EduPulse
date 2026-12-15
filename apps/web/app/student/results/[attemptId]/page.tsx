"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";

import { getQuizReview } from "@/services/students.service";

interface ReviewQuestion {
  number: number;
  question: string;
  options: {
    A: string;
    B: string;
    C: string;
    D: string;
  };
  yourAnswer: 1 | 2 | 3 | 4 | null;
  correctAnswer: 1 | 2 | 3 | 4;
  isCorrect: boolean;
}

interface QuizReview {
  quizTitle: string;
  subject: string;
  score: number | null;
  totalMarks: number;
  submittedAt: string;
  questions: ReviewQuestion[];
}

const ANSWER_LETTERS: Record<1 | 2 | 3 | 4, "A" | "B" | "C" | "D"> = {
  1: "A",
  2: "B",
  3: "C",
  4: "D",
};

function describeAnswer(
  options: ReviewQuestion["options"],
  answer: 1 | 2 | 3 | 4 | null,
) {
  if (answer === null) {
    return "Not answered";
  }

  const letter = ANSWER_LETTERS[answer];

  return `${letter}. ${options[letter]}`;
}

export default function QuizReviewPage() {
  const params = useParams();
  const attemptId = params?.attemptId as string;

  const [review, setReview] =
    useState<QuizReview | null>(null);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  useEffect(() => {

    let cancelled = false;

    async function load() {

      try {

        const data = await getQuizReview(attemptId);

        if (!cancelled) {
          setReview(data);
        }

      } catch (err: any) {

        if (!cancelled) {
          setError(
            err.response?.data?.message ||
              "Failed to load this quiz review.",
          );
        }

      } finally {

        if (!cancelled) {
          setLoading(false);
        }

      }

    }

    load();

    return () => {
      cancelled = true;
    };

  }, [attemptId]);

  if (loading) {
    return (
      <p className="text-gray-500">
        Loading your review...
      </p>
    );
  }

  if (error || !review) {
    return (
      <div>
        <p className="text-red-500">
          {error || "This review could not be found."}
        </p>

        <Link
          href="/student/results"
          className="mt-4 inline-block text-sm text-gray-500 hover:underline"
        >
          ← Back to Results
        </Link>
      </div>
    );
  }

  const percentage =
    review.totalMarks > 0
      ? Math.round(
          ((review.score ?? 0) / review.totalMarks) * 100,
        )
      : 0;

  return (
    <div className="mx-auto max-w-3xl">

      <Link
        href="/student/results"
        className="text-sm text-gray-500 hover:underline"
      >
        ← Back to Results
      </Link>

      {/* Header */}
      <div className="mt-4 rounded-lg border bg-white p-6">
        <h1 className="text-2xl font-bold">
          {review.quizTitle}
        </h1>

        <p className="mt-1 text-sm text-gray-500">
          {review.subject}
        </p>

        <div className="mt-4 flex flex-wrap gap-x-8 gap-y-2">
          <div>
            <p className="text-sm text-gray-500">Score</p>
            <p className="mt-1 text-xl font-bold">
              {review.score ?? 0} / {review.totalMarks}
            </p>
          </div>

          <div>
            <p className="text-sm text-gray-500">Percentage</p>
            <p className="mt-1 text-xl font-bold">
              {percentage}%
            </p>
          </div>

          <div>
            <p className="text-sm text-gray-500">Submitted</p>
            <p className="mt-1 text-xl font-bold">
              {new Date(review.submittedAt).toLocaleDateString()}
            </p>
          </div>
        </div>
      </div>

      {/* Questions */}
      <div className="mt-6 space-y-4">
        {review.questions.map((q) => (
          <div
            key={q.number}
            className="rounded-lg border bg-white p-6"
          >
            <div className="flex items-start justify-between gap-4">
              <p className="text-sm text-gray-500">
                Question {q.number}
              </p>

              <span
                className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium ${
                  q.isCorrect
                    ? "bg-green-100 text-green-700"
                    : "bg-red-100 text-red-700"
                }`}
              >
                {q.isCorrect ? "✓ Correct" : "✗ Incorrect"}
              </span>
            </div>

            <p className="mt-2 text-lg font-medium">
              {q.question}
            </p>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <p className="text-sm text-gray-500">
                  Your answer
                </p>

                <p
                  className={`mt-1 font-medium ${
                    q.isCorrect ? "text-green-700" : "text-red-700"
                  }`}
                >
                  {describeAnswer(q.options, q.yourAnswer)}
                </p>
              </div>

              {!q.isCorrect && (
                <div>
                  <p className="text-sm text-gray-500">
                    Correct answer
                  </p>

                  <p className="mt-1 font-medium text-green-700">
                    {describeAnswer(q.options, q.correctAnswer)}
                  </p>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-6 flex gap-4">
        <Link
          href="/student/results"
          className="rounded-md border px-4 py-2 text-sm"
        >
          ← Back to Results
        </Link>

        <Link
          href="/student/quizzes"
          className="rounded-md border px-4 py-2 text-sm"
        >
          Back to Quizzes
        </Link>
      </div>

    </div>
  );
}
