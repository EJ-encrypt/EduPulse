"use client";
import { errorMessage } from "@/lib/errors";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { rowLink } from "@/lib/row-link";

import { getMyQuizzes } from "@/services/quiz.service";

interface QuizListItem {
  id: string;
  title: string;
  type: "PRACTICE" | "TEST";
  durationMinutes: number | null;
  totalMarks: number;
  isPublished: boolean;
  createdAt: string;
  class: { level: string };
  subject: { name: string };
  questions: unknown[];
  participation: { took: number; classSize: number };
}

export default function TeacherQuizzesPage() {
  const router = useRouter();
  const [quizzes, setQuizzes] =
    useState<QuizListItem[]>([]);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  useEffect(() => {
    async function load() {
      try {
        const data = await getMyQuizzes();
        setQuizzes(data);
      } catch (err) {
        setError(
          errorMessage(err, "Failed to load your quizzes."),
        );
      } finally {
        setLoading(false);
      }
    }

    load();
  }, []);

  return (
    <div>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">
            Quizzes
          </h1>

          <p className="mt-1 text-muted-foreground">
            Create and manage quizzes for your classes.
          </p>
        </div>

        <Link
          href="/teacher/quizzes/new"
          className="ep-btn rounded-lg px-5 py-2 font-medium"
        >
          Create Quiz
        </Link>
      </div>

      {loading ? (
        <p className="mt-6 text-muted-foreground">
          Loading quizzes...
        </p>
      ) : error ? (
        <p className="mt-6 text-destructive">
          {error}
        </p>
      ) : quizzes.length === 0 ? (
        <div className="mt-6 ep-card p-6 text-sm text-muted-foreground">
          You haven&apos;t created any quizzes yet.
        </div>
      ) : (
        <div className="mt-6 overflow-hidden ep-card">
          <table className="w-full">
            <thead className="border-b bg-muted/50">
              <tr>
                <th className="px-4 py-3 text-left text-sm font-medium">
                  Title
                </th>
                <th className="px-4 py-3 text-left text-sm font-medium">
                  Class
                </th>
                <th className="px-4 py-3 text-left text-sm font-medium">
                  Subject
                </th>
                <th className="px-4 py-3 text-left text-sm font-medium">
                  Type
                </th>
                <th className="px-4 py-3 text-left text-sm font-medium">
                  Questions
                </th>
                <th className="px-4 py-3 text-left text-sm font-medium">
                  Total Marks
                </th>
                <th className="px-4 py-3 text-left text-sm font-medium">
                  Duration
                </th>
                <th className="px-4 py-3 text-left text-sm font-medium">
                  Status
                </th>
                <th className="px-4 py-3 text-left text-sm font-medium">
                  Took it
                </th>
                <th className="px-4 py-3 text-left text-sm font-medium">
                  Created
                </th>

              </tr>
            </thead>

            <tbody>
              {quizzes.map((quiz) => (
                <tr
                  key={quiz.id}
                  {...rowLink(() => router.push(`/teacher/quizzes/${quiz.id}`))}
                  title="Open results"
                  className="ep-row ep-row-link border-b last:border-b-0"
                >
                  <td className="px-4 py-3 text-sm font-medium">
                    {quiz.title}
                  </td>
                  <td className="px-4 py-3 text-sm">
                    {quiz.class.level}
                  </td>
                  <td className="px-4 py-3 text-sm">
                    {quiz.subject.name}
                  </td>
                  <td className="px-4 py-3 text-sm">
                    {quiz.type === "PRACTICE" ? "Practice" : "Test"}
                  </td>
                  <td className="px-4 py-3 text-sm">
                    {quiz.questions.length}
                  </td>
                  <td className="px-4 py-3 text-sm">
                    {quiz.totalMarks}
                  </td>
                  <td className="px-4 py-3 text-sm">
                    {quiz.durationMinutes
                      ? `${quiz.durationMinutes} min`
                      : "—"}
                  </td>
                  <td className="px-4 py-3 text-sm">
                    <span
                      className={`rounded-full px-2 py-1 text-xs font-medium ${
                        quiz.isPublished
                          ? "bg-brand-soft text-brand-strong"
                          : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {quiz.isPublished ? "Published" : "Draft"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-sm tabular-nums">
                    {quiz.isPublished ? (
                      <span
                        className={
                          quiz.participation.took < quiz.participation.classSize
                            ? "font-medium text-destructive"
                            : "font-medium text-brand-strong"
                        }
                        title={`${quiz.participation.classSize - quiz.participation.took} still to take it`}
                      >
                        {quiz.participation.took} of {quiz.participation.classSize}
                      </span>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-sm text-muted-foreground">
                    {new Date(quiz.createdAt).toLocaleDateString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
