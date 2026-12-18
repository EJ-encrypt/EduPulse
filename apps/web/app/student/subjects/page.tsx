"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import {
  getStudentSubjects,
  getSubjectQuizzes,
} from "@/services/students.service";
import { AnimatedValue } from "@/components/ui/animated-value";
import { PageLoader } from "@/components/ui/page-loader";

interface Subject {
  subjectId: string;
  subjectName: string;
}

interface CompletedQuiz {
  id: string;
  title: string;
  score: string;
  percentage: number;
  submittedAt: string;
}

interface AvailableQuiz {
  id: string;
  title: string;
  description: string | null;
  type: "PRACTICE" | "TEST";
  durationMinutes: number | null;
  totalMarks: number;
}

interface AreaToImprove {
  quizId: string;
  quizTitle: string;
  percentage: number;
}

interface SubjectPerformance {
  availableQuizzes: AvailableQuiz[];
  completedQuizzes: CompletedQuiz[];
  averagePercentage: number;
  recentResults: CompletedQuiz[];
  areasToImprove: AreaToImprove[];
  recommendedPractice: AvailableQuiz[];
}

function QuizCard({
  quiz,
  onStart,
}: {
  quiz: AvailableQuiz;
  onStart: () => void;
}) {
  return (
    <div className="ep-card p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="font-semibold">
            {quiz.title}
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
          </div>
        </div>

        <button
          onClick={onStart}
          className="shrink-0 ep-btn rounded-lg px-4 py-2 text-sm"
        >
          Start Quiz
        </button>
      </div>
    </div>
  );
}

export default function StudentSubjectsPage() {
  const router = useRouter();

  const [subjects, setSubjects] =
    useState<Subject[]>([]);

  const [loadingSubjects, setLoadingSubjects] =
    useState(true);

  const [subjectsError, setSubjectsError] =
    useState("");

  const [selectedSubjectId, setSelectedSubjectId] =
    useState<string | null>(null);

  const [data, setData] =
    useState<SubjectPerformance | null>(null);

  const [loadingData, setLoadingData] =
    useState(false);

  const [dataError, setDataError] =
    useState("");

  useEffect(() => {

    async function loadSubjects() {

      try {

        const subjectsData =
          await getStudentSubjects();

        setSubjects(subjectsData);

        if (subjectsData.length > 0) {
          setSelectedSubjectId(subjectsData[0].subjectId);
        }

      } catch (err: any) {

        setSubjectsError(
          err.response?.data?.message ||
            "Failed to load your subjects.",
        );

      } finally {
        setLoadingSubjects(false);
      }

    }

    loadSubjects();

  }, []);

  useEffect(() => {

    if (!selectedSubjectId) {
      return;
    }

    let cancelled = false;

    async function loadSubjectData() {

      setLoadingData(true);
      setDataError("");

      try {

        const result =
          await getSubjectQuizzes(selectedSubjectId as string);

        if (!cancelled) {
          setData(result);
        }

      } catch (err: any) {

        if (!cancelled) {
          setDataError(
            err.response?.data?.message ||
              "Failed to load subject performance.",
          );
        }

      } finally {

        if (!cancelled) {
          setLoadingData(false);
        }

      }

    }

    loadSubjectData();

    return () => {
      cancelled = true;
    };

  }, [selectedSubjectId]);

  const selectedSubject =
    subjects.find(
      (subject) => subject.subjectId === selectedSubjectId,
    ) ?? null;

  if (loadingSubjects) {
    return (
      <PageLoader label="Loading subjects…" />
    );
  }

  if (subjectsError) {
    return (
      <p className="text-destructive">
        {subjectsError}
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

  return (
    <div>

      {/* Subject selector */}
      <div className="max-w-xs">
        <label className="mb-1 block text-sm font-medium">
          Subject
        </label>

        <select
          className="w-full rounded-md border p-2"
          value={selectedSubjectId ?? ""}
          onChange={(e) =>
            setSelectedSubjectId(e.target.value)
          }
        >
          {subjects.map((subject) => (
            <option
              key={subject.subjectId}
              value={subject.subjectId}
            >
              {subject.subjectName}
            </option>
          ))}
        </select>
      </div>

      {loadingData ? (
        <p className="mt-6 text-muted-foreground">
          Loading subject performance...
        </p>
      ) : dataError ? (
        <p className="mt-6 text-destructive">
          {dataError}
        </p>
      ) : data && selectedSubject ? (
        <div className="mt-6 space-y-8">

          {/* Subject header */}
          <h1 className="text-2xl font-bold">
            {selectedSubject.subjectName}
          </h1>

          {/* Stat tiles */}
          <div className="ep-stagger grid gap-4 md:grid-cols-3">
            <div className="ep-card p-6">
              <p className="text-sm text-muted-foreground">
                Quizzes Taken
              </p>

              <p className="mt-2 text-3xl font-bold">
                <AnimatedValue value={data.completedQuizzes.length} />
              </p>
            </div>

            <div className="ep-card p-6">
              <p className="text-sm text-muted-foreground">
                Average Score
              </p>

              <p className="mt-2 text-3xl font-bold">
                <AnimatedValue value={data.averagePercentage} suffix="%" />
              </p>
            </div>

            <div className="ep-card p-6">
              <p className="text-sm text-muted-foreground">
                Available
              </p>

              <p className="mt-2 text-3xl font-bold">
                <AnimatedValue value={data.availableQuizzes.length} />
              </p>
            </div>
          </div>

          {/* Performance + Recent Results */}
          <div className="grid gap-6 lg:grid-cols-2">

            <div>
              <h2 className="text-xl font-semibold">
                Performance
              </h2>

              {data.recentResults.length === 0 ? (
                <p className="mt-3 text-sm text-muted-foreground">
                  Complete a quiz to see your performance here.
                </p>
              ) : (
                <div className="mt-3 space-y-3">
                  {data.recentResults.map((quiz) => (
                    <div key={quiz.id}>
                      <div className="flex items-center justify-between text-sm">
                        <span className="truncate">
                          {quiz.title}
                        </span>

                        <span className="font-medium">
                          {quiz.percentage}%
                        </span>
                      </div>

                      <div className="mt-1 h-2 w-full rounded-full bg-muted">
                        <div
                          className={`h-2 rounded-full ${
                            quiz.percentage >= 70
                              ? "bg-primary"
                              : "bg-amber-500"
                          }`}
                          style={{
                            width: `${Math.min(quiz.percentage, 100)}%`,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h2 className="text-xl font-semibold">
                Recent Results
              </h2>

              {data.recentResults.length === 0 ? (
                <p className="mt-3 text-sm text-muted-foreground">
                  No completed quizzes yet.
                </p>
              ) : (
                <div className="mt-3 space-y-2">
                  {data.recentResults.map((quiz) => (
                    <div
                      key={quiz.id}
                      className="ep-card p-4"
                    >
                      <div className="flex items-center justify-between">
                        <p className="font-medium">
                          {quiz.title}
                        </p>

                        <p className="text-sm font-semibold">
                          {quiz.score}
                        </p>
                      </div>

                      <p className="mt-1 text-xs text-muted-foreground">
                        Submitted{" "}
                        {new Date(quiz.submittedAt).toLocaleDateString()}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

          </div>

          {/* Areas to Improve */}
          <div>
            <h2 className="text-xl font-semibold">
              Areas to Improve
            </h2>

            <p className="mt-1 text-sm text-muted-foreground">
              Based on your lowest-scoring quizzes in this subject —
              this is not a topic-level diagnosis.
            </p>

            {data.completedQuizzes.length === 0 ? (
              <p className="mt-3 text-sm text-muted-foreground">
                Complete some quizzes to see areas to improve.
              </p>
            ) : data.areasToImprove.length === 0 ? (
              <p className="mt-3 text-sm text-muted-foreground">
                No specific areas of concern right now — nice work.
              </p>
            ) : (
              <div className="mt-3 space-y-2">
                {data.areasToImprove.map((area) => (
                  <div
                    key={area.quizId}
                    className="ep-card p-4"
                  >
                    <p className="font-medium">
                      {area.quizTitle}
                    </p>

                    <p className="mt-1 text-sm text-muted-foreground">
                      Scored {area.percentage}%
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Available Quizzes + Recommended Practice */}
          <div className="grid gap-6 lg:grid-cols-2">

            <div>
              <h2 className="text-xl font-semibold">
                Available Quizzes
              </h2>

              {data.availableQuizzes.length === 0 ? (
                <p className="mt-3 text-sm text-muted-foreground">
                  No quizzes are available for this subject right now.
                </p>
              ) : (
                <div className="mt-3 space-y-3">
                  {data.availableQuizzes.map((quiz) => (
                    <QuizCard
                      key={quiz.id}
                      quiz={quiz}
                      onStart={() =>
                        router.push(`/student/quiz/${quiz.id}`)
                      }
                    />
                  ))}
                </div>
              )}
            </div>

            <div>
              <h2 className="text-xl font-semibold">
                Recommended Practice
              </h2>

              {data.recommendedPractice.length === 0 ? (
                <p className="mt-3 text-sm text-muted-foreground">
                  No practice recommendations right now.
                </p>
              ) : (
                <div className="mt-3 space-y-3">
                  {data.recommendedPractice.map((quiz) => (
                    <QuizCard
                      key={quiz.id}
                      quiz={quiz}
                      onStart={() =>
                        router.push(`/student/quiz/${quiz.id}`)
                      }
                    />
                  ))}
                </div>
              )}
            </div>

          </div>

        </div>
      ) : null}

    </div>
  );
}
