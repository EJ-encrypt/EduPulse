"use client";

import { Fragment, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ChevronDown } from "lucide-react";
import { rowLink } from "@/lib/row-link";

import {
  getTeacherMockClassResults,
  type MockClassResults,
  type MockClassResultStudent,
} from "@/services/bece-pulse-teacher.service";
import { PageLoader } from "@/components/ui/page-loader";
import { positionsFor } from "@/lib/positions";

function StatusBadge({
  label,
  tone,
}: {
  label: string;
  tone: "green" | "gray";
}) {
  return (
    <span
      className={`rounded-full px-2 py-0.5 text-xs font-medium ${
        tone === "green"
          ? "bg-brand-soft text-brand-strong"
          : "bg-muted text-muted-foreground"
      }`}
    >
      {label}
    </span>
  );
}

function formatDate(date: string | null) {
  if (!date) {
    return null;
  }

  return new Date(date).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function StudentResultDetail({ student }: { student: MockClassResultStudent }) {
  return (
    <div>

      <p className="text-sm font-semibold">
        Mock Aggregate: {student.aggregate}
      </p>

      <div className="mt-3">
        <h4 className="text-xs font-semibold uppercase text-muted-foreground">
          Core
        </h4>

        <ul className="mt-1 divide-y rounded-md border bg-card">
          {student.core.map((subject) => (
            <li
              key={subject.subjectId}
              className="flex items-center justify-between px-3 py-2 text-sm"
            >
              <span>{subject.subjectName}</span>
              <span>Grade {subject.grade}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-3">
        <h4 className="text-xs font-semibold uppercase text-muted-foreground">
          Eligible
        </h4>

        <ul className="mt-1 divide-y rounded-md border bg-card">
          {student.eligible.map((subject) => (
            <li
              key={subject.subjectId}
              className="flex items-center justify-between px-3 py-2 text-sm"
            >
              <span>{subject.subjectName}</span>

              <span className="flex items-center gap-2">
                Grade {subject.grade}

                {subject.selected && (
                  <span className="rounded-full bg-brand-soft px-2 py-0.5 text-xs font-medium text-brand-strong">
                    Selected
                  </span>
                )}
              </span>
            </li>
          ))}
        </ul>
      </div>

    </div>
  );
}

export default function TeacherMockClassResultsPage() {
  const params = useParams();
  const classId = params?.classId as string;
  const mockId = params?.mockId as string;

  const [results, setResults] = useState<MockClassResults | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [pending, setPending] = useState(false);
  const [expandedStudentId, setExpandedStudentId] = useState<string | null>(null);

  useEffect(() => {

    if (!classId || !mockId) {
      return;
    }

    let cancelled = false;

    async function load() {

      setLoading(true);
      setLoadError("");
      setPending(false);

      try {

        const data = await getTeacherMockClassResults(mockId, classId);

        if (!cancelled) {
          setResults(data);
        }

      } catch (err: any) {

        if (cancelled) {
          return;
        }

        if (err.response?.status === 409) {
          setPending(true);
        } else {
          setLoadError(
            err.response?.data?.message || "Failed to load Mock results.",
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

  }, [classId, mockId]);

  function toggleStudent(studentId: string) {
    setExpandedStudentId((prev) => (prev === studentId ? null : studentId));
  }

  if (loading) {
    return (
      <PageLoader label="Loading results…" />
    );
  }

  if (pending) {
    return (
      <div>
        <Link href={`/teacher/bece-pulse/classes/${classId}`} className="ep-back">
          <ArrowLeft className="h-4 w-4" /> Back to mocks
        </Link>

        <p className="mt-4 rounded-md border bg-card p-4 text-sm text-foreground">
          Mock results are not available yet. Teachers must complete all
          required scores before class results are released.
        </p>
      </div>
    );
  }

  if (loadError || !results) {
    return (
      <p className="text-destructive">
        {loadError || "This Mock's results could not be found."}
      </p>
    );
  }

  const formattedDate = formatDate(results.mockDate);
  const positions = positionsFor(results.students.map((s) => s.aggregate));

  return (
    <div>

      <Link href={`/teacher/bece-pulse/classes/${classId}`} className="ep-back">
        <ArrowLeft className="h-4 w-4" /> Back to mocks
      </Link>

      <div className="mt-4">
        <h1 className="text-3xl font-bold">
          BECE Pulse
        </h1>

        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h2 className="text-lg font-semibold">
            Mock {results.mockNumber} · {results.mockName}
          </h2>

          <StatusBadge
            label={results.isActive ? "Active" : "Inactive"}
            tone={results.isActive ? "green" : "gray"}
          />

          <StatusBadge label="Complete" tone="green" />
        </div>

        {formattedDate && (
          <p className="mt-1 text-sm text-muted-foreground">
            {formattedDate}
          </p>
        )}

        <p className="mt-1 text-sm text-muted-foreground">
          Class: {results.className}
        </p>

        <p className="text-sm text-muted-foreground">
          {results.students.length} student{results.students.length === 1 ? "" : "s"}
        </p>
      </div>

      <div className="mt-6 overflow-hidden ep-card">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="border-b bg-muted/50">
              <tr>
                <th className="px-4 py-2 text-left text-sm font-medium">
                  Rank
                </th>

                <th className="px-4 py-2 text-left text-sm font-medium">
                  Student
                </th>

                <th className="px-4 py-2 text-left text-sm font-medium">
                  Student ID
                </th>

                <th className="px-4 py-2 text-left text-sm font-medium">
                  Mock Aggregate
                </th>

                <th className="w-10 px-4 py-2" aria-label="Details" />
              </tr>
            </thead>

            <tbody>
              {results.students.map((student, index) => {

                const isExpanded = expandedStudentId === student.studentId;

                return (
                  <Fragment key={student.studentId}>

                    <tr
                      {...rowLink(() => toggleStudent(student.studentId))}
                      aria-expanded={isExpanded}
                      title={isExpanded ? "Hide subject grades" : "Show subject grades"}
                      className={`ep-row ep-row-link border-b last:border-b-0 ${isExpanded ? "bg-brand-soft/50" : ""}`}
                    >
                      <td className="px-4 py-3 text-sm">
                        {positions[index]}
                      </td>

                      <td className="px-4 py-3 text-sm">
                        {student.name}
                      </td>

                      <td className="px-4 py-3 text-sm text-muted-foreground">
                        {student.studentCode ?? "—"}
                      </td>

                      <td className="px-4 py-3 text-sm font-semibold">
                        {student.aggregate}
                      </td>

                      <td className="px-4 py-3 text-sm">
                        <ChevronDown
                          className={`h-4 w-4 text-muted-foreground transition-transform ${isExpanded ? "rotate-180 text-primary" : ""}`}
                        />
                      </td>
                    </tr>

                    {isExpanded && (
                      <tr className="border-b bg-muted/50 last:border-b-0">
                        <td colSpan={5} className="px-4 py-4">
                          <StudentResultDetail student={student} />
                        </td>
                      </tr>
                    )}

                  </Fragment>
                );

              })}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
}
