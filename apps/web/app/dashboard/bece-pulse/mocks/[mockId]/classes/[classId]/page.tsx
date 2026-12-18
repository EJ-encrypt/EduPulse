"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ChevronDown } from "lucide-react";

import { getMockClassResults } from "@/services/bece-pulse.service";
import type { MockClassResults, MockClassResultStudent } from "@/services/bece-pulse-teacher.service";
import { PageLoader } from "@/components/ui/page-loader";
import { positionsFor } from "@/lib/positions";
import { cn } from "@/lib/utils";

function gradeTone(grade: number) {
  if (grade <= 3) return "bg-brand-soft text-brand-strong";
  if (grade <= 6) return "bg-amber-500/15 text-amber-700 dark:text-amber-300";
  return "bg-destructive/10 text-destructive";
}

function GradeTile({ name, grade, note }: { name: string; grade: number; note?: string }) {
  return (
    <li className="flex items-center justify-between gap-3 rounded-lg border bg-card px-3 py-2 text-sm">
      <span className="min-w-0">
        <span className="block truncate">{name}</span>
        {note && <span className="block text-[11px] text-muted-foreground">{note}</span>}
      </span>
      <span className={cn("shrink-0 rounded-md px-2 py-0.5 text-sm font-semibold tabular-nums", gradeTone(grade))}>{grade}</span>
    </li>
  );
}

function StudentGrades({ student }: { student: MockClassResultStudent }) {
  return (
    <div className="grid gap-4 border-t bg-muted/30 px-5 py-4 md:grid-cols-2">
      <div>
        <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Core subjects</h4>
        <ul className="mt-2 space-y-2">
          {student.core.map((s) => (
            <GradeTile key={s.subjectId} name={s.subjectName} grade={s.grade} />
          ))}
        </ul>
      </div>
      <div>
        <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Elective subjects</h4>
        <ul className="mt-2 space-y-2">
          {student.eligible.map((s) => (
            <GradeTile key={s.subjectId} name={s.subjectName} grade={s.grade} note={s.selected ? "Counted in aggregate" : "Not counted"} />
          ))}
        </ul>
      </div>
    </div>
  );
}

export default function AdminMockClassResultsPage() {
  const params = useParams();
  const mockId = params?.mockId as string;
  const classId = params?.classId as string;

  const [results, setResults] = useState<MockClassResults | null>(null);
  const [error, setError] = useState("");
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    if (!mockId || !classId) return;
    getMockClassResults(mockId, classId)
      .then(setResults)
      .catch((err) =>
        setError(
          err.response?.status === 409
            ? "Results for this class are not ready yet. They open once every subject's scores are entered."
            : err.response?.data?.message || "Failed to load results.",
        ),
      );
  }, [mockId, classId]);

  const back = (
    <Link href={`/dashboard/bece-pulse/mocks/${mockId}`} className="ep-back">
      <ArrowLeft className="h-4 w-4" /> Back to mock
    </Link>
  );

  if (error) {
    return (
      <div className="p-4 sm:p-6 lg:p-8">
        {back}
        <p className="ep-card mt-4 p-5 text-sm">{error}</p>
      </div>
    );
  }
  if (!results) return <PageLoader label="Loading results…" />;

  const students = results.students;
  const positions = positionsFor(students.map((s) => s.aggregate));
  const aggregates = students.map((s) => s.aggregate);
  const average = aggregates.length ? Math.round((aggregates.reduce((a, b) => a + b, 0) / aggregates.length) * 10) / 10 : null;

  return (
    <div className="mx-auto max-w-5xl p-4 sm:p-6 lg:p-8">
      {back}

      <p className="mt-5 text-xs font-semibold uppercase tracking-wide text-brand">
        Mock {results.mockNumber} · {results.mockName}
      </p>
      <h1 className="mt-1 text-3xl font-bold tracking-tight">{results.className} results</h1>
      <p className="mt-1 text-muted-foreground">Open a student to see their grade in every subject. Lower aggregates are better.</p>

      <dl className="mt-6 grid grid-cols-3 gap-3">
        <div className="ep-card p-4">
          <dt className="text-xs text-muted-foreground">Students</dt>
          <dd className="mt-1 text-2xl font-bold tabular-nums">{students.length}</dd>
        </div>
        <div className="ep-card p-4">
          <dt className="text-xs text-muted-foreground">Average aggregate</dt>
          <dd className="mt-1 text-2xl font-bold tabular-nums">{average ?? "—"}</dd>
        </div>
        <div className="ep-card p-4">
          <dt className="text-xs text-muted-foreground">Best · Worst</dt>
          <dd className="mt-1 text-2xl font-bold tabular-nums">
            {aggregates.length ? `${Math.min(...aggregates)} · ${Math.max(...aggregates)}` : "—"}
          </dd>
        </div>
      </dl>

      <ul className="ep-card mt-6 divide-y overflow-hidden">
        <li className="grid grid-cols-[3rem_minmax(0,1fr)_6rem_1.5rem] gap-3 bg-muted/50 px-5 py-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
          <span>Pos.</span>
          <span>Student</span>
          <span className="text-right">Aggregate</span>
          <span />
        </li>
        {students.map((st, i) => {
          const isOpen = open === st.studentId;
          return (
            <li key={st.studentId}>
              <button
                type="button"
                onClick={() => setOpen(isOpen ? null : st.studentId)}
                aria-expanded={isOpen}
                className={cn(
                  "grid w-full grid-cols-[3rem_minmax(0,1fr)_6rem_1.5rem] items-center gap-3 px-5 py-3 text-left text-sm transition-colors hover:bg-brand-soft/40",
                  isOpen && "bg-brand-soft/40",
                )}
              >
                <span className="font-semibold tabular-nums">{positions[i]}</span>
                <span className="min-w-0">
                  <span className="block truncate font-medium">{st.name}</span>
                  <span className="block text-xs text-muted-foreground">{st.studentCode ?? "—"}</span>
                </span>
                <span className="text-right text-lg font-bold tabular-nums">{st.aggregate}</span>
                <ChevronDown className={cn("h-4 w-4 text-muted-foreground transition-transform", isOpen && "rotate-180 text-primary")} />
              </button>
              {isOpen && <StudentGrades student={st} />}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
