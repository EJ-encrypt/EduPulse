"use client";

import { useEffect, useState } from "react";

import {
  getMyClasses,
  getClassSubjectPerformance,
} from "@/services/teacher-dashboard.service";
import { AnimatedValue } from "@/components/ui/animated-value";
import { PageLoader } from "@/components/ui/page-loader";
import { errorMessage } from "@/lib/errors";

interface ClassGroup {
  id: string;
  level: string;
  subjects: { id: string; name: string }[];
}

interface QuizHistoryEntry {
  quizId: string;
  quizTitle: string;
  score: string;
  percentage: number;
  submittedAt: string;
}

interface StudentPerformance {
  studentId: string;
  studentCode: string | null;
  name: string;
  averagePercentage: number;
  quizzesTaken: number;
  quizHistory: QuizHistoryEntry[];
}

interface ClassSubjectPerformance {
  classId: string;
  className: string;
  subjectId: string;
  subjectName: string;
  students: StudentPerformance[];
}

export default function TeacherClassesPage() {
  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const [classes, setClasses] =
    useState<ClassGroup[]>([]);

  const [selectedClassId, setSelectedClassId] =
    useState<string | null>(null);

  const [selectedSubjectId, setSelectedSubjectId] =
    useState<string | null>(null);

  const [perfResult, setPerfResult] = useState<{
    key: string;
    data: ClassSubjectPerformance | null;
    error: string;
  } | null>(null);

  const perfKey =
    selectedClassId && selectedSubjectId ? `${selectedClassId}:${selectedSubjectId}` : null;
  const perfCurrent = perfKey && perfResult?.key === perfKey ? perfResult : null;
  const performance = perfCurrent?.data ?? null;
  const performanceError = perfCurrent?.error ?? "";
  const loadingPerformance = perfKey !== null && perfCurrent === null;

  useEffect(() => {

    async function load() {

      try {

        const classesData = await getMyClasses();

        setClasses(classesData.classes);

        if (classesData.classes.length > 0) {
          const firstClass = classesData.classes[0];

          setSelectedClassId(firstClass.id);

          if (firstClass.subjects.length > 0) {
            setSelectedSubjectId(firstClass.subjects[0].id);
          }
        }

      } catch (err) {

        setError(
          errorMessage(err, "Failed to load your classes."),
        );

      } finally {
        setLoading(false);
      }

    }

    load();

  }, []);

  useEffect(() => {
    if (!selectedClassId || !selectedSubjectId) return;
    const key = `${selectedClassId}:${selectedSubjectId}`;
    let cancelled = false;

    getClassSubjectPerformance(selectedClassId, selectedSubjectId)
      .then((data) => {
        if (!cancelled) setPerfResult({ key, data, error: "" });
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setPerfResult({
            key,
            data: null,
            error: errorMessage(err, "Failed to load student data for this class and subject."),
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [selectedClassId, selectedSubjectId]);

  function handleSelectClass(classId: string) {
    setSelectedClassId(classId);

    const nextClass = classes.find(
      (schoolClass) => schoolClass.id === classId,
    );

    setSelectedSubjectId(
      nextClass && nextClass.subjects.length > 0
        ? nextClass.subjects[0].id
        : null,
    );
  }

  function handleSelectSubject(subjectId: string) {
    setSelectedSubjectId(subjectId);
  }

  if (loading) {
    return (
      <PageLoader label="Loading your classes…" />
    );
  }

  if (error) {
    return (
      <p className="text-destructive">
        {error}
      </p>
    );
  }

  const selectedClass =
    classes.find(
      (schoolClass) => schoolClass.id === selectedClassId,
    ) ?? null;

  const selectedSubject =
    selectedClass?.subjects.find(
      (subject) => subject.id === selectedSubjectId,
    ) ?? null;

  const students = performance?.students ?? [];

  // "Participating" = students with at least one submitted attempt for
  // this class + subject. Class Average / Highest Average / Lowest
  // Average are all computed over this set only, matching the
  // methodology already established on this page (distinct from the
  // Teacher Dashboard's separate, flattened-attempts calculation).
  const participated = students.filter(
    (student) => student.quizzesTaken > 0,
  );

  const classAverage =
    participated.length > 0
      ? Number(
          (
            participated.reduce(
              (sum, student) => sum + student.averagePercentage,
              0,
            ) / participated.length
          ).toFixed(2),
        )
      : null;

  const highestAverage =
    participated.length > 0
      ? Math.max(
          ...participated.map(
            (student) => student.averagePercentage,
          ),
        )
      : null;

  const lowestAverage =
    participated.length > 0
      ? Math.min(
          ...participated.map(
            (student) => student.averagePercentage,
          ),
        )
      : null;

  // Quizzes Taken = number of distinct published quizzes with at least
  // one submitted attempt. Every quizHistory entry is, by construction,
  // an already-submitted attempt on an already-published quiz (a
  // student can only start a published quiz), so counting distinct
  // quizIds across all students' quizHistory is exactly this metric.
  const distinctQuizIdsTaken = new Set(
    students.flatMap((student) =>
      student.quizHistory.map((entry) => entry.quizId),
    ),
  );

  const quizzesTakenCount = distinctQuizIdsTaken.size;

  // Highest/Lowest Score: cross-quiz, so comparison must be by
  // percentage (different quizzes have different totalMarks — raw
  // marks are not comparable across quizzes).
  const allAttempts = students.flatMap((student) =>
    student.quizHistory.map((entry) => ({
      studentName: student.name,
      percentage: entry.percentage,
    })),
  );

  const highestScoreEntry =
    allAttempts.length > 0
      ? allAttempts.reduce((best, current) =>
          current.percentage > best.percentage ? current : best,
        )
      : null;

  const lowestScoreEntry =
    allAttempts.length > 0
      ? allAttempts.reduce((worst, current) =>
          current.percentage < worst.percentage ? current : worst,
        )
      : null;

  // Ranking: participants sorted by cumulative average descending,
  // followed by non-participants (kept visible, not fabricated a score).
  const ranking = [
    ...[...participated].sort(
      (a, b) => b.averagePercentage - a.averagePercentage,
    ),
    ...students.filter((student) => student.quizzesTaken === 0),
  ];

  return (
    <div>

      <div>
        <h1 className="text-3xl font-bold">
          Classes
        </h1>

        <p className="mt-1 text-muted-foreground">
          Select a class and subject to see class-wide performance.
        </p>
      </div>

      {classes.length === 0 ? (
        <p className="mt-6 text-sm text-muted-foreground">
          You have no assigned classes yet. Contact your
          school administrator.
        </p>
      ) : (
        <>
          {/* Assigned class/subject navigation */}
          <div className="mt-6 flex flex-wrap gap-4">
            <div>
              <label className="mb-1 block text-sm font-medium">
                Class
              </label>

              <select
                value={selectedClassId ?? ""}
                onChange={(e) =>
                  handleSelectClass(e.target.value)
                }
                className="rounded-md border p-2"
              >
                {classes.map((schoolClass) => (
                  <option
                    key={schoolClass.id}
                    value={schoolClass.id}
                  >
                    {schoolClass.level}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
                Subject
              </label>

              <select
                value={selectedSubjectId ?? ""}
                onChange={(e) =>
                  handleSelectSubject(e.target.value)
                }
                className="rounded-md border p-2"
                disabled={
                  !selectedClass ||
                  selectedClass.subjects.length === 0
                }
              >
                {selectedClass?.subjects.map((subject) => (
                  <option
                    key={subject.id}
                    value={subject.id}
                  >
                    {subject.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {selectedClass && selectedSubject && (
            <div className="mt-6">

              {/* Selected class + subject header */}
              <h2 className="text-xl font-semibold">
                {selectedClass.level} • {selectedSubject.name}
              </h2>

              {loadingPerformance ? (
                <p className="mt-3 text-sm text-muted-foreground">
                  Loading class performance...
                </p>
              ) : performanceError ? (
                <p className="mt-3 text-sm text-destructive">
                  {performanceError}
                </p>
              ) : (
                <>
                  {/* Analytics cards */}
                  <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    <div className="ep-card p-5">
                      <p className="text-sm text-muted-foreground">
                        Quizzes Taken
                      </p>
                      <p className="mt-1 text-2xl font-bold">
                        <AnimatedValue value={quizzesTakenCount} />
                      </p>
                    </div>

                    <div className="ep-card p-5">
                      <p className="text-sm text-muted-foreground">
                        Class Average
                      </p>
                      <p className="mt-1 text-2xl font-bold">
                        {classAverage !== null
                          ? `${classAverage}%`
                          : "—"}
                      </p>
                    </div>

                    <div className="ep-card p-5">
                      <p className="text-sm text-muted-foreground">
                        Highest Average
                      </p>
                      <p className="mt-1 text-2xl font-bold">
                        {highestAverage !== null
                          ? `${highestAverage}%`
                          : "—"}
                      </p>
                    </div>

                    <div className="ep-card p-5">
                      <p className="text-sm text-muted-foreground">
                        Lowest Average
                      </p>
                      <p className="mt-1 text-2xl font-bold">
                        {lowestAverage !== null
                          ? `${lowestAverage}%`
                          : "—"}
                      </p>
                    </div>

                    <div className="ep-card p-5">
                      <p className="text-sm text-muted-foreground">
                        Highest Score
                      </p>
                      {highestScoreEntry ? (
                        <>
                          <p className="mt-1 text-2xl font-bold">
                            <AnimatedValue value={highestScoreEntry.percentage} suffix="%" />
                          </p>
                          <p className="text-sm text-muted-foreground">
                            {highestScoreEntry.studentName}
                          </p>
                        </>
                      ) : (
                        <p className="mt-1 text-2xl font-bold">
                          —
                        </p>
                      )}
                    </div>

                    <div className="ep-card p-5">
                      <p className="text-sm text-muted-foreground">
                        Lowest Score
                      </p>
                      {lowestScoreEntry ? (
                        <>
                          <p className="mt-1 text-2xl font-bold">
                            <AnimatedValue value={lowestScoreEntry.percentage} suffix="%" />
                          </p>
                          <p className="text-sm text-muted-foreground">
                            {lowestScoreEntry.studentName}
                          </p>
                        </>
                      ) : (
                        <p className="mt-1 text-2xl font-bold">
                          —
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Student ranking */}
                  <div className="mt-8">
                    <h3 className="text-lg font-semibold">
                      Student Ranking
                    </h3>

                    <div className="mt-3 overflow-hidden ep-card">
                      {ranking.length === 0 ? (
                        <div className="p-6 text-sm text-muted-foreground">
                          No students are enrolled in this
                          class yet.
                        </div>
                      ) : (
                        <table className="w-full">
                          <thead className="border-b bg-muted/50">
                            <tr>
                              <th className="px-6 py-3 text-left">
                                Rank
                              </th>
                              <th className="px-6 py-3 text-left">
                                Student Name
                              </th>
                              <th className="px-6 py-3 text-left">
                                Average Score (%)
                              </th>
                            </tr>
                          </thead>

                          <tbody>
                            {ranking.map((student, index) => (
                              <tr
                                key={student.studentId}
                                className="ep-row border-b last:border-b-0"
                              >
                                <td className="px-6 py-4">
                                  {index + 1}
                                </td>
                                <td className="px-6 py-4">
                                  {student.name}
                                </td>
                                <td className="px-6 py-4">
                                  {student.quizzesTaken > 0
                                    ? `${student.averagePercentage}%`
                                    : "—"}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
          )}
        </>
      )}

    </div>
  );
}
