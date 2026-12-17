"use client";

import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  ClipboardCheck,
  ClipboardList,
  Plus,
  School,
  TrendingUp,
} from "lucide-react";
import { useEffect, useState } from "react";

import {
  getTeacherDashboard,
  getMyClasses,
  getClassSubjectPerformance,
} from "@/services/teacher-dashboard.service";
import { AnimatedValue } from "@/components/ui/animated-value";
import { PageLoader } from "@/components/ui/page-loader";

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
      <PageLoader label="Loading your dashboard…" />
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
      <div className="ep-stagger grid gap-4 md:grid-cols-3">
        {[
          { label: "Teaching assignments", value: summary.totalTeachingAssignments, icon: BookOpen },
          { label: "Classes taught", value: classes.length, icon: School },
          { label: "Quizzes created", value: totalQuizzes, icon: ClipboardList },
        ].map((stat) => (
          <div key={stat.label} className="ep-card flex items-center gap-4 p-6">
            <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-soft text-brand-strong">
              <stat.icon className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm text-muted-foreground">{stat.label}</p>
              <p className="mt-0.5 text-3xl font-bold">
                <AnimatedValue value={stat.value} />
              </p>
            </div>
          </div>
        ))}
      </div>

      <div className="ep-stagger mt-6 grid gap-4 sm:grid-cols-3">
        {[
          { href: "/teacher/quizzes/new", title: "Create a quiz", text: "Set questions for a class.", icon: Plus },
          { href: "/teacher/performance", title: "Class performance", text: "See strengths and weak topics.", icon: TrendingUp },
          { href: "/teacher/bece-pulse", title: "BECE Pulse", text: "Enter and review mock results.", icon: ClipboardCheck },
        ].map((action) => (
          <Link key={action.href} href={action.href} className="ep-card ep-card-link group flex items-center gap-4 p-5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-strong transition-colors group-hover:bg-primary group-hover:text-white">
              <action.icon className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{action.title}</p>
              <p className="text-sm text-muted-foreground">{action.text}</p>
            </div>
            <ArrowRight className="h-4 w-4 text-muted-foreground transition-all group-hover:translate-x-1 group-hover:text-brand" />
          </Link>
        ))}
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
                  className="ep-card p-4"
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
                <div className="mt-6 ep-card p-6">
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
