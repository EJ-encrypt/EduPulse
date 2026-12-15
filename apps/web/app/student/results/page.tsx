"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { getStudentResults } from "@/services/students.service";

interface AttemptResult {
  id: string;
  score: number | null;
  totalMarks: number;
  submittedAt: string;
  quiz: {
    title: string;
    subject: {
      name: string;
    };
  };
}

export default function StudentResultsPage() {
  const router = useRouter();

  const [results, setResults] =
    useState<AttemptResult[]>([]);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  useEffect(() => {

    async function load() {

      try {

        const data = await getStudentResults();
        setResults(data);

      } catch (err: any) {

        setError(
          err.response?.data?.message ||
            "Failed to load your results.",
        );

      } finally {
        setLoading(false);
      }

    }

    load();

  }, []);

  if (loading) {
    return (
      <p className="text-gray-500">
        Loading your results...
      </p>
    );
  }

  if (error) {
    return (
      <p className="text-red-500">
        {error}
      </p>
    );
  }

  return (
    <div>
      <div>
        <h1 className="text-3xl font-bold">
          Results
        </h1>

        <p className="mt-1 text-gray-500">
          Your completed quizzes and their scores.
        </p>
      </div>

      {results.length === 0 ? (
        <p className="mt-6 text-sm text-gray-500">
          You haven&apos;t completed any quizzes yet.
        </p>
      ) : (
        <div className="mt-6 space-y-3">
          {results.map((attempt) => {

            const percentage =
              attempt.totalMarks > 0
                ? Math.round(
                    ((attempt.score ?? 0) / attempt.totalMarks) *
                      100,
                  )
                : 0;

            return (
              <div
                key={attempt.id}
                className="flex items-center justify-between rounded-lg border bg-white p-5"
              >
                <div>
                  <p className="font-semibold">
                    {attempt.quiz.title}
                  </p>

                  <p className="mt-1 text-sm text-gray-500">
                    {attempt.quiz.subject.name}
                  </p>

                  <p className="mt-1 text-xs text-gray-500">
                    Submitted{" "}
                    {new Date(
                      attempt.submittedAt,
                    ).toLocaleDateString()}
                  </p>
                </div>

                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <p className="font-semibold">
                      {attempt.score ?? 0} / {attempt.totalMarks}
                    </p>

                    <p className="text-sm text-gray-500">
                      {percentage}%
                    </p>
                  </div>

                  <button
                    onClick={() =>
                      router.push(`/student/results/${attempt.id}`)
                    }
                    className="shrink-0 rounded-md border px-4 py-2 text-sm"
                  >
                    Review Quiz
                  </button>
                </div>
              </div>
            );

          })}
        </div>
      )}
    </div>
  );
}
