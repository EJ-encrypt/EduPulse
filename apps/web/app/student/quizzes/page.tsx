"use client";
import { errorMessage } from "@/lib/errors";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import {
  getStudentSubjects,
  getSubjectQuizzes,
  getStudentResults,
} from "@/services/students.service";
import { PageLoader } from "@/components/ui/page-loader";

interface Subject {
  subjectId: string;
  subjectName: string;
}

interface AvailableQuizItem {
  id: string;
  title: string;
  description: string | null;
  type: "PRACTICE" | "TEST";
  durationMinutes: number | null;
  totalMarks: number;
  teacher: string;
  subjectId: string;
  subjectName: string;
}

interface InProgressQuizItem {
  quizId: string;
  attemptId: string;
  title: string;
  type: "PRACTICE" | "TEST";
  durationMinutes: number | null;
  totalMarks: number;
  startedAt: string;
  expiresAt: string | null;
  subjectId: string;
  subjectName: string;
}

interface CompletedQuizItem {
  id: string;
  title: string;
  score: string;
  percentage: number;
  submittedAt: string;
  subjectId: string;
  subjectName: string;
}

function formatTeacherName(teacher: string) {
  return teacher.replace(/\s+/g, " ").trim();
}

export default function StudentQuizzesPage() {
  const router = useRouter();

  const [subjects, setSubjects] =
    useState<Subject[]>([]);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const [partialError, setPartialError] =
    useState("");

  const [selectedSubjectId, setSelectedSubjectId] =
    useState("");

  const [availableQuizzes, setAvailableQuizzes] =
    useState<AvailableQuizItem[]>([]);

  const [inProgressQuizzes, setInProgressQuizzes] =
    useState<InProgressQuizItem[]>([]);

  const [completedQuizzes, setCompletedQuizzes] =
    useState<CompletedQuizItem[]>([]);

  // Maps quizId -> attemptId, resolved from the results list, since the
  // per-subject completed-quiz entries only carry the quiz's own id.
  const [attemptIdByQuizId, setAttemptIdByQuizId] =
    useState<Record<string, string>>({});

  useEffect(() => {

    async function load() {

      try {

        const [subjectsData, resultsData]: [Subject[], { id: string; quizId: string }[]] =
          await Promise.all([
            getStudentSubjects(),
            getStudentResults().catch(() => []),
          ]);

        setSubjects(subjectsData);

        const nextAttemptMap: Record<string, string> = {};

        for (const attempt of resultsData) {
          nextAttemptMap[attempt.quizId] = attempt.id;
        }

        setAttemptIdByQuizId(nextAttemptMap);

        const results =
          await Promise.allSettled(
            subjectsData.map((subject) =>
              getSubjectQuizzes(subject.subjectId).then(
                (data) => ({ subject, data }),
              ),
            ),
          );

        const nextAvailable: AvailableQuizItem[] = [];
        const nextInProgress: InProgressQuizItem[] = [];
        const nextCompleted: CompletedQuizItem[] = [];

        let failedCount = 0;

        for (const result of results) {

          if (result.status === "rejected") {
            failedCount++;
            continue;
          }

          const { subject, data } = result.value;

          for (const quiz of data.availableQuizzes ?? []) {
            nextAvailable.push({
              ...quiz,
              subjectId: subject.subjectId,
              subjectName: subject.subjectName,
            });
          }

          for (const quiz of data.inProgressQuizzes ?? []) {
            nextInProgress.push({
              ...quiz,
              subjectId: subject.subjectId,
              subjectName: subject.subjectName,
            });
          }

          for (const quiz of data.completedQuizzes ?? []) {
            nextCompleted.push({
              ...quiz,
              subjectId: subject.subjectId,
              subjectName: subject.subjectName,
            });
          }

        }

        setAvailableQuizzes(nextAvailable);
        setInProgressQuizzes(nextInProgress);
        setCompletedQuizzes(nextCompleted);

        if (failedCount > 0) {
          setPartialError(
            `Couldn't load quizzes for ${failedCount} of your ${subjectsData.length} subject${
              subjectsData.length === 1 ? "" : "s"
            }. Try refreshing the page.`,
          );
        }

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

  if (loading) {
    return (
      <PageLoader label="Loading your quizzes…" />
    );
  }

  if (error) {
    return (
      <p className="text-destructive">
        {error}
      </p>
    );
  }

  if (subjects.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No subjects have been assigned to your class yet.
      </p>
    );
  }

  const filteredAvailable = selectedSubjectId
    ? availableQuizzes.filter(
        (quiz) => quiz.subjectId === selectedSubjectId,
      )
    : availableQuizzes;

  const filteredInProgress = selectedSubjectId
    ? inProgressQuizzes.filter(
        (quiz) => quiz.subjectId === selectedSubjectId,
      )
    : inProgressQuizzes;

  const filteredCompleted = selectedSubjectId
    ? completedQuizzes.filter(
        (quiz) => quiz.subjectId === selectedSubjectId,
      )
    : completedQuizzes;

  return (
    <div>
      <div>
        <h1 className="text-3xl font-bold">
          Quizzes
        </h1>

        <p className="mt-1 text-muted-foreground">
          Start available quizzes, track quizzes in progress,
          and review what you&apos;ve completed.
        </p>
      </div>

      {partialError && (
        <p className="mt-4 text-sm text-amber-600">
          {partialError}
        </p>
      )}

      {/* Subject filter */}
      <div className="mt-6 max-w-xs">
        <label className="mb-1 block text-sm font-medium">
          Subject
        </label>

        <select
          value={selectedSubjectId}
          onChange={(e) => setSelectedSubjectId(e.target.value)}
          className="w-full rounded-md border p-2"
        >
          <option value="">All Subjects</option>

          {subjects.map((subject) => (
            <option key={subject.subjectId} value={subject.subjectId}>
              {subject.subjectName}
            </option>
          ))}
        </select>
      </div>

      {/* Available */}
      <div className="mt-8">
        <h2 className="text-xl font-semibold">
          Available
        </h2>

        {filteredAvailable.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">
            No quizzes are available right now.
          </p>
        ) : (
          <div className="mt-3 grid gap-4 md:grid-cols-2">
            {filteredAvailable.map((quiz) => (
              <div
                key={quiz.id}
                className="ep-card p-5"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="font-semibold">
                      {quiz.title}
                    </p>

                    <p className="mt-1 text-sm text-muted-foreground">
                      {quiz.subjectName}
                    </p>

                    {quiz.description && (
                      <p className="mt-1 text-sm text-muted-foreground">
                        {quiz.description}
                      </p>
                    )}

                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                      <span className="rounded-full bg-muted px-2 py-0.5">
                        {quiz.type === "TEST" ? "Test" : "Practice"}
                      </span>

                      <span className="rounded-full bg-brand-soft px-2 py-0.5 text-brand-strong">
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

                      {quiz.teacher && (
                        <span>
                          {formatTeacherName(quiz.teacher)}
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    onClick={() =>
                      router.push(`/student/quiz/${quiz.id}`)
                    }
                    className="shrink-0 ep-btn rounded-lg px-4 py-2 text-sm"
                  >
                    Start Quiz
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* In Progress */}
      <div className="mt-8">
        <h2 className="text-xl font-semibold">
          In Progress
        </h2>

        {filteredInProgress.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">
            No quizzes in progress.
          </p>
        ) : (
          <div className="mt-3 grid gap-4 md:grid-cols-2">
            {filteredInProgress.map((quiz) => (
              <div
                key={quiz.attemptId}
                className="ep-card p-5"
              >
                <p className="font-semibold">
                  {quiz.title}
                </p>

                <p className="mt-1 text-sm text-muted-foreground">
                  {quiz.subjectName}
                </p>

                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-amber-700 dark:text-amber-300">
                    In Progress
                  </span>

                  {quiz.expiresAt && (
                    <span>
                      Expires{" "}
                      {new Date(quiz.expiresAt).toLocaleString()}
                    </span>
                  )}
                </div>

                <p className="mt-3 text-xs text-muted-foreground">
                  Resuming an in-progress quiz isn&apos;t available
                  yet. Contact your teacher if you need help with
                  this attempt.
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Completed */}
      <div className="mt-8">
        <h2 className="text-xl font-semibold">
          Completed
        </h2>

        {filteredCompleted.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">
            No completed quizzes yet.
          </p>
        ) : (
          <div className="mt-3 space-y-3">
            {filteredCompleted.map((quiz) => (
              <div
                key={quiz.id}
                className="flex items-center justify-between ep-card p-5"
              >
                <div>
                  <p className="font-semibold">
                    {quiz.title}
                  </p>

                  <p className="mt-1 text-sm text-muted-foreground">
                    {quiz.subjectName}
                  </p>

                  <p className="mt-1 text-xs text-muted-foreground">
                    Submitted{" "}
                    {new Date(quiz.submittedAt).toLocaleDateString()}
                  </p>
                </div>

                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <p className="font-semibold">
                      {quiz.score}
                    </p>

                    <p className="text-sm text-muted-foreground">
                      {quiz.percentage}%
                    </p>
                  </div>

                  <button
                    onClick={() => {
                      const attemptId = attemptIdByQuizId[quiz.id];

                      router.push(
                        attemptId
                          ? `/student/results/${attemptId}`
                          : "/student/results",
                      );
                    }}
                    className="shrink-0 ep-btn-outline rounded-lg px-4 py-2 font-medium text-sm"
                  >
                    Review Quiz
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
