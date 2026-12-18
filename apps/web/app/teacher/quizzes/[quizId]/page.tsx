"use client";
import { errorMessage } from "@/lib/errors";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import {
  getQuizAnalytics,
  getQuizResults,
} from "@/services/quiz.service";
import { AnimatedValue } from "@/components/ui/animated-value";
import { PageLoader } from "@/components/ui/page-loader";

interface QuizAnalytics {
  quizTitle: string;
  className: string;
  subjectName: string;
  totalStudents: number;
  attempted: number;
  notTaken: { name: string; studentCode: string | null }[];
  averageScore: {
    marks: string;
    percentage: number;
  };
  highestScore: string;
  lowestScore: string;
  passRate: number;
}

interface QuizResultRow {
  attemptId: string;
  pendingMarking: boolean;
  student: string;
  score: number | null;
  totalMarks: number;
  percentage: number;
  submittedAt: string;
}

interface QuizResults {
  quiz: {
    title: string;
    theoryQuestions: number;
    subject: string;
    class: string;
  };
  results: QuizResultRow[];
}

const PASS_THRESHOLD = 50;

export default function TeacherQuizResultsPage() {
  const params = useParams();
  const quizId = params?.quizId as string;

  const [analytics, setAnalytics] =
    useState<QuizAnalytics | null>(null);

  const [results, setResults] =
    useState<QuizResults | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {

    let cancelled = false;

    async function load() {

      try {

        const [analyticsData, resultsData] =
          await Promise.all([
            getQuizAnalytics(quizId),
            getQuizResults(quizId),
          ]);

        if (!cancelled) {
          setAnalytics(analyticsData);
          setResults(resultsData);
        }

      } catch (err) {

        if (!cancelled) {
          setError(
            errorMessage(err, "Failed to load this quiz's results."),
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

  }, [quizId]);

  if (loading) {
    return (
      <PageLoader label="Loading quiz results…" />
    );
  }

  if (error || !analytics || !results) {
    return (
      <div>
        <p className="text-destructive">
          {error || "This quiz's results could not be found."}
        </p>

        <Link href="/teacher/quizzes" className="mt-4 ep-back">
          <ArrowLeft className="h-4 w-4" /> Back to quizzes
        </Link>
      </div>
    );
  }

  return (
    <div>
      <Link href="/teacher/quizzes" className="ep-back">
          <ArrowLeft className="h-4 w-4" /> Back to quizzes
        </Link>

      {/* Header */}
      <div className="mt-4">
        <h1 className="text-3xl font-bold">
          {analytics.quizTitle}
        </h1>

        <p className="mt-1 text-muted-foreground">
          {analytics.className} • {analytics.subjectName}
        </p>
      </div>

      {/* Analytics cards */}
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="ep-card p-5">
          <p className="text-sm text-muted-foreground">
            Took it
          </p>
          <p className="mt-1 text-2xl font-bold">
            {analytics.attempted} of {analytics.totalStudents}
          </p>
          {analytics.notTaken.length > 0 && (
            <p className="text-sm text-destructive">
              {analytics.notTaken.length} still to take it
            </p>
          )}
        </div>

        <div className="ep-card p-5">
          <p className="text-sm text-muted-foreground">
            Average Score
          </p>
          <p className="mt-1 text-2xl font-bold">
            <AnimatedValue value={analytics.averageScore.marks} />
          </p>
          <p className="text-sm text-muted-foreground">
            {analytics.averageScore.percentage}%
          </p>
        </div>

        <div className="ep-card p-5">
          <p className="text-sm text-muted-foreground">
            Highest Score
          </p>
          <p className="mt-1 text-2xl font-bold">
            <AnimatedValue value={analytics.highestScore} />
          </p>
        </div>

        <div className="ep-card p-5">
          <p className="text-sm text-muted-foreground">
            Lowest Score
          </p>
          <p className="mt-1 text-2xl font-bold">
            <AnimatedValue value={analytics.lowestScore} />
          </p>
        </div>

        <div className="ep-card p-5">
          <p className="text-sm text-muted-foreground">
            Pass Rate
          </p>
          <p className="mt-1 text-2xl font-bold">
            <AnimatedValue value={analytics.passRate} suffix="%" />
          </p>
        </div>
      </div>

      {/* Student results */}
      <div className="mt-8">
        <h2 className="text-xl font-semibold">
          Student Results
        </h2>

        {results.results.some((r) => r.pendingMarking) && (
          <p className="mt-2 rounded-lg bg-amber-500/15 px-3 py-2 text-sm text-amber-800 dark:text-amber-300">
            {results.results.filter((r) => r.pendingMarking).length} submission(s) have written answers waiting for
            you to mark. Their scores count objective questions only until you do.
          </p>
        )}

        {results.results.length === 0 ? (
          <div className="mt-3 ep-card p-6 text-sm text-muted-foreground">
            No students have submitted this quiz yet.
          </div>
        ) : (
          <div className="mt-3 overflow-hidden ep-card">
            <table className="w-full">
              <thead className="border-b bg-muted/50">
                <tr>
                  <th className="px-4 py-3 text-left text-sm font-medium">
                    Student
                  </th>
                  <th className="px-4 py-3 text-left text-sm font-medium">
                    Score
                  </th>
                  <th className="px-4 py-3 text-left text-sm font-medium">
                    Percentage
                  </th>
                  <th className="px-4 py-3 text-left text-sm font-medium">
                    Submitted At
                  </th>
                  {results.quiz.theoryQuestions > 0 && (
                    <th className="px-4 py-3 text-left text-sm font-medium">
                      Written answers
                    </th>
                  )}
                </tr>
              </thead>

              <tbody>
                {results.results.map((row, index) => {

                  const belowPassThreshold =
                    row.percentage < PASS_THRESHOLD;

                  return (
                    <tr
                      key={`${row.student}-${index}`}
                      className="ep-row border-b last:border-b-0"
                    >
                      <td className="px-4 py-3 text-sm">
                        {row.student}
                      </td>

                      <td className="px-4 py-3 text-sm">
                        {row.score ?? 0}/{row.totalMarks}
                      </td>

                      <td className="px-4 py-3 text-sm">
                        <span
                          className={`rounded-full px-2 py-1 text-xs font-medium ${
                            belowPassThreshold
                              ? "bg-destructive/10 text-destructive"
                              : "bg-brand-soft text-brand-strong"
                          }`}
                        >
                          {row.percentage}%
                        </span>
                      </td>

                      <td className="px-4 py-3 text-sm text-muted-foreground">
                        {new Date(row.submittedAt).toLocaleDateString()}
                      </td>

                      {results.quiz.theoryQuestions > 0 && (
                        <td className="px-4 py-3 text-sm">
                          <Link
                            href={`/teacher/quizzes/${quizId}/mark/${row.attemptId}`}
                            className={
                              row.pendingMarking
                                ? "ep-btn inline-flex rounded-full px-3 py-1 text-xs font-medium"
                                : "ep-btn-outline inline-flex rounded-full px-3 py-1 text-xs font-medium"
                            }
                          >
                            {row.pendingMarking ? "Mark now" : "Marked · view"}
                          </Link>
                        </td>
                      )}
                    </tr>
                  );

                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Who has not taken it yet */}
      {analytics.notTaken.length > 0 && (
        <div className="mt-8">
          <h2 className="text-xl font-semibold">
            Not taken yet{" "}
            <span className="text-base font-normal text-muted-foreground">
              ({analytics.notTaken.length} of {analytics.totalStudents})
            </span>
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Students in {analytics.className} who have not submitted this quiz.
          </p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {analytics.notTaken.map((st) => (
              <li
                key={st.studentCode ?? st.name}
                className="rounded-full border bg-card px-3 py-1.5 text-sm"
              >
                {st.name}
                {st.studentCode && (
                  <span className="ml-2 text-xs text-muted-foreground">{st.studentCode}</span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
