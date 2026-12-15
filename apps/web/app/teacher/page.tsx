"use client";

import { useEffect, useState } from "react";

import {
  getTeacherDashboard,
  getMyClasses,
  getClassSubjectPerformance,
} from "@/services/teacher-dashboard.service";

interface AssignmentSummaryRow {
  classId: string;
  className: string;
  subjectId: string;
  subjectName: string;
  studentCount: number;
  quizCount: number;
  averagePerformance: number;
}

interface DashboardSummary {
  totalTeachingAssignments: number;
  classes: AssignmentSummaryRow[];
}

interface ClassGroup {
  id: string;
  level: string;
  subjects: { id: string; name: string }[];
}

interface ClassSubjectPerformance {
  classId: string;
  className: string;
  subjectId: string;
  subjectName: string;
  students: { studentId: string; name: string }[];
}

export default function TeacherDashboardPage() {
  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const [summary, setSummary] =
    useState<DashboardSummary | null>(null);

  const [classes, setClasses] =
    useState<ClassGroup[]>([]);

  const [selectedClassId, setSelectedClassId] =
    useState<string | null>(null);

  const [selectedSubjectId, setSelectedSubjectId] =
    useState<string | null>(null);

  const [performance, setPerformance] =
    useState<ClassSubjectPerformance | null>(null);

  const [loadingPerformance, setLoadingPerformance] =
    useState(false);

  useEffect(() => {

    async function load() {

      try {

        const [dashboardData, classesData] =
          await Promise.all([
            getTeacherDashboard(),
            getMyClasses(),
          ]);

        setSummary(dashboardData);
        setClasses(classesData.classes);

        if (classesData.classes.length > 0) {
          const firstClass = classesData.classes[0];

          setSelectedClassId(firstClass.id);

          if (firstClass.subjects.length > 0) {
            setSelectedSubjectId(firstClass.subjects[0].id);
          }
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

  useEffect(() => {

    if (!selectedClassId || !selectedSubjectId) {
      setPerformance(null);
      return;
    }

    let cancelled = false;

    setLoadingPerformance(true);

    getClassSubjectPerformance(
      selectedClassId,
      selectedSubjectId,
    )
      .then((data) => {
        if (!cancelled) {
          setPerformance(data);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setPerformance(null);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingPerformance(false);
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

  const selectedClass =
    classes.find(
      (schoolClass) => schoolClass.id === selectedClassId,
    ) ?? null;

  const selectedSubject =
    selectedClass?.subjects.find(
      (subject) => subject.id === selectedSubjectId,
    ) ?? null;

  const totalQuizzes = summary.classes.reduce(
    (sum, row) => sum + row.quizCount,
    0,
  );

  return (
    <div>

      {/* Summary */}
      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-lg border bg-white p-6">
          <p className="text-sm text-gray-500">
            Teaching Assignments
          </p>

          <p className="mt-2 text-3xl font-bold">
            {summary.totalTeachingAssignments}
          </p>
        </div>

        <div className="rounded-lg border bg-white p-6">
          <p className="text-sm text-gray-500">
            Classes Taught
          </p>

          <p className="mt-2 text-3xl font-bold">
            {classes.length}
          </p>
        </div>

        <div className="rounded-lg border bg-white p-6">
          <p className="text-sm text-gray-500">
            Quizzes Created
          </p>

          <p className="mt-2 text-3xl font-bold">
            {totalQuizzes}
          </p>
        </div>
      </div>

      {/* Assigned classes + class/subject workspace */}
      <div className="mt-8 grid gap-6 lg:grid-cols-3">

        <div className="lg:col-span-1">
          <h2 className="text-xl font-semibold">
            Assigned Classes
          </h2>

          {classes.length === 0 ? (
            <p className="mt-3 text-sm text-gray-500">
              You have no assigned classes yet. Contact
              your school administrator.
            </p>
          ) : (
            <div className="mt-3 space-y-3">
              {classes.map((schoolClass) => (
                <div
                  key={schoolClass.id}
                  className="rounded-lg border bg-white p-4"
                >
                  <p className="font-medium">
                    {schoolClass.level}
                  </p>

                  <ul className="mt-2 space-y-1 text-sm text-gray-600">
                    {schoolClass.subjects.map((subject) => (
                      <li key={subject.id}>
                        • {subject.name}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-2">
          <h2 className="text-xl font-semibold">
            Class Workspace
          </h2>

          {classes.length === 0 ? null : (
            <>
              <div className="mt-3 flex flex-wrap gap-4">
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
                      setSelectedSubjectId(e.target.value)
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
                <div className="mt-6 rounded-lg border bg-white p-6">
                  <p className="font-semibold">
                    {selectedClass.level} — {selectedSubject.name}
                  </p>

                  {loadingPerformance ? (
                    <p className="mt-2 text-sm text-gray-500">
                      Loading...
                    </p>
                  ) : (
                    performance && (
                      <p className="mt-2 text-sm text-gray-500">
                        {performance.students.length} student
                        {performance.students.length === 1
                          ? ""
                          : "s"}{" "}
                        enrolled in this class.
                      </p>
                    )
                  )}

                  <p className="mt-4 text-sm text-gray-500">
                    Quizzes, student performance, class
                    performance, and analytics for this
                    class and subject will appear here in
                    a future update.
                  </p>
                </div>
              )}
            </>
          )}
        </div>

      </div>

    </div>
  );
}
