"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import {
  getStudentDashboard,
  getStudentSubjects,
  getSubjectQuizzes,
} from "@/services/students.service";

interface DashboardSummary {
  subjectsCount: number;
  quizzesTaken: number;
  averagePercentage: number;
}

interface Subject {
  subjectId: string;
  subjectName: string;
}

interface AvailableQuiz {
  id: string;
  title: string;
  description: string | null;
  type: "PRACTICE" | "TEST";
  durationMinutes: number | null;
  totalMarks: number;
}

interface SubjectQuizzes {
  availableQuizzes: AvailableQuiz[];
}

export default function StudentDashboardPage() {
  const router = useRouter();

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const [summary, setSummary] =
    useState<DashboardSummary | null>(null);

  const [subjects, setSubjects] =
    useState<Subject[]>([]);

  const [quizzesBySubject, setQuizzesBySubject] =
    useState<Record<string, SubjectQuizzes>>({});

  const [selectedSubjectId, setSelectedSubjectId] =
    useState<string | null>(null);

  useEffect(() => {

    async function load() {

      try {

        const [dashboardData, subjectsData] =
          await Promise.all([
            getStudentDashboard(),
            getStudentSubjects(),
          ]);

        setSummary(dashboardData.summary);
        setSubjects(subjectsData);

        const quizEntries =
          await Promise.all(
            subjectsData.map(
              async (subject: Subject) => {
                const data =
                  await getSubjectQuizzes(subject.subjectId);

                return [subject.subjectId, data] as const;
              },
            ),
          );

        const quizMap: Record<string, SubjectQuizzes> = {};

        for (const [subjectId, data] of quizEntries) {
          quizMap[subjectId] = data;
        }

        setQuizzesBySubject(quizMap);

        if (subjectsData.length > 0) {
          setSelectedSubjectId(subjectsData[0].subjectId);
        }

      } catch (err: any) {

        setError(
          err.response?.data?.message ||
            "Failed to load your dashboard.",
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
        Loading your dashboard...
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

  if (!summary) {
    return null;
  }

  const selectedQuizzes =
    selectedSubjectId
      ? quizzesBySubject[selectedSubjectId]?.availableQuizzes ?? []
      : [];

  return (
    <div>

      {/* Summary */}
      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-lg border bg-white p-6">
          <p className="text-sm text-gray-500">
            Subjects
          </p>

          <p className="mt-2 text-3xl font-bold">
            {summary.subjectsCount}
          </p>
        </div>

        <div className="rounded-lg border bg-white p-6">
          <p className="text-sm text-gray-500">
            Quizzes Taken
          </p>

          <p className="mt-2 text-3xl font-bold">
            {summary.quizzesTaken}
          </p>
        </div>

        <div className="rounded-lg border bg-white p-6">
          <p className="text-sm text-gray-500">
            Average Score
          </p>

          <p className="mt-2 text-3xl font-bold">
            {summary.averagePercentage}%
          </p>
        </div>
      </div>

      {/* Subjects + quizzes */}
      <div className="mt-8 grid gap-6 lg:grid-cols-3">

        <div className="lg:col-span-1">
          <h2 className="text-xl font-semibold">
            Subjects
          </h2>

          {subjects.length === 0 ? (
            <p className="mt-3 text-sm text-gray-500">
              No subjects have been assigned to your class yet.
            </p>
          ) : (
            <div className="mt-3 space-y-2">
              {subjects.map((subject) => {

                const quizData =
                  quizzesBySubject[subject.subjectId];

                const availableCount =
                  quizData?.availableQuizzes.length ?? 0;

                const isSelected =
                  subject.subjectId === selectedSubjectId;

                return (
                  <button
                    key={subject.subjectId}
                    onClick={() =>
                      setSelectedSubjectId(subject.subjectId)
                    }
                    className={`w-full rounded-lg border p-4 text-left transition ${
                      isSelected
                        ? "border-black bg-black text-white"
                        : "bg-white hover:bg-gray-50"
                    }`}
                  >
                    <p className="font-medium">
                      {subject.subjectName}
                    </p>

                    <p
                      className={`mt-1 text-xs ${
                        isSelected ? "text-gray-300" : "text-gray-500"
                      }`}
                    >
                      {availableCount > 0
                        ? `${availableCount} quiz${
                            availableCount === 1 ? "" : "zes"
                          } available`
                        : "No quizzes available"}
                    </p>
                  </button>
                );

              })}
            </div>
          )}
        </div>

        <div className="lg:col-span-2">
          <h2 className="text-xl font-semibold">
            Available Quizzes
          </h2>

          {subjects.length === 0 ? null : selectedQuizzes.length === 0 ? (
            <p className="mt-3 text-sm text-gray-500">
              No quizzes are available for this subject right now.
            </p>
          ) : (
            <div className="mt-3 space-y-3">
              {selectedQuizzes.map((quiz) => (
                <div
                  key={quiz.id}
                  className="rounded-lg border bg-white p-5"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="font-semibold">
                        {quiz.title}
                      </p>

                      {quiz.description && (
                        <p className="mt-1 text-sm text-gray-500">
                          {quiz.description}
                        </p>
                      )}

                      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500">
                        <span className="rounded-full bg-gray-100 px-2 py-0.5">
                          {quiz.type === "TEST" ? "Test" : "Practice"}
                        </span>

                        <span className="rounded-full bg-green-100 px-2 py-0.5 text-green-700">
                          Available
                        </span>

                        {quiz.durationMinutes != null && (
                          <span>
                            {quiz.durationMinutes} min
                          </span>
                        )}

                        <span>
                          {quiz.totalMarks} marks
                        </span>
                      </div>
                    </div>

                    <button
                      onClick={() =>
                        router.push(`/student/quiz/${quiz.id}`)
                      }
                      className="shrink-0 rounded-md bg-black px-4 py-2 text-sm text-white"
                    >
                      Start Quiz
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

      </div>

    </div>
  );
}
