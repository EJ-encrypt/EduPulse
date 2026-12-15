"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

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

export default function StudentDashboardPage() {
  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const [summary, setSummary] =
    useState<DashboardSummary | null>(null);

  const [availableCount, setAvailableCount] =
    useState<number | null>(null);

  useEffect(() => {

    async function load() {

      try {

        const [dashboardData, subjectsData] =
          await Promise.all([
            getStudentDashboard(),
            getStudentSubjects(),
          ]);

        setSummary(dashboardData.summary);

        const results =
          await Promise.allSettled(
            (subjectsData as Subject[]).map(
              (subject) => getSubjectQuizzes(subject.subjectId),
            ),
          );

        const total = results.reduce((sum, result) => {
          if (result.status !== "fulfilled") {
            return sum;
          }

          return sum + (result.value.availableQuizzes?.length ?? 0);
        }, 0);

        setAvailableCount(total);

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

      {/* Available quizzes preview */}
      <div className="mt-6 flex items-center justify-between rounded-lg border bg-white p-6">
        <div>
          <p className="text-sm text-gray-500">
            Available Quizzes
          </p>

          <p className="mt-1 text-2xl font-bold">
            {availableCount !== null
              ? `${availableCount} quiz${
                  availableCount === 1 ? "" : "zes"
                } available`
              : "—"}
          </p>
        </div>

        <Link
          href="/student/quizzes"
          className="shrink-0 rounded-md bg-black px-4 py-2 text-sm text-white"
        >
          View All Quizzes
        </Link>
      </div>

    </div>
  );
}
