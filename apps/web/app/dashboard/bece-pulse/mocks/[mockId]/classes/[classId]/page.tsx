"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ChevronDown, Loader2, PencilLine } from "lucide-react";

import { correctMockResult, getMockClassResults } from "@/services/bece-pulse.service";
import type {
  MockClassResultSubjectGrade,
  MockClassResults,
  MockClassResultStudent,
} from "@/services/bece-pulse-teacher.service";
import { useApp } from "@/components/providers/app-providers";
import { PageLoader } from "@/components/ui/page-loader";
import { errorMessage, errorStatus } from "@/lib/errors";
import { positionsFor } from "@/lib/positions";
import { cn } from "@/lib/utils";

function gradeTone(grade: number) {
  if (grade <= 3) return "bg-brand-soft text-brand-strong";
  if (grade <= 6) return "bg-amber-500/15 text-amber-700 dark:text-amber-300";
  return "bg-destructive/10 text-destructive";
}

/** One subject's grade, with an inline form to correct the score. */
function GradeTile({
  subject,
  note,
  onCorrected,
}: {
  subject: MockClassResultSubjectGrade;
  note?: string;
  onCorrected: () => Promise<void>;
}) {
  const { notify } = useApp();
  const [editing, setEditing] = useState(false);
  const [raw, setRaw] = useState(String(subject.rawScore ?? ""));
  const [max, setMax] = useState(String(subject.maxScore ?? ""));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const rawScore = Number(raw);
    const maxScore = Number(max);
    if (!Number.isFinite(rawScore) || !Number.isFinite(maxScore) || maxScore <= 0 || rawScore < 0 || rawScore > maxScore) {
      setError("Enter a score between 0 and the total.");
      return;
    }
    if (!subject.resultId) return;
    setSaving(true);
    setError("");
    try {
      await correctMockResult(subject.resultId, { rawScore, maxScore });
      notify(`${subject.subjectName} corrected.`);
      setEditing(false);
      await onCorrected();
    } catch (err) {
      setError(errorMessage(err, "Could not save the correction."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <li className="rounded-lg border bg-card px-3 py-2 text-sm">
      <div className="flex items-center justify-between gap-3">
        <span className="min-w-0">
          <span className="block truncate">{subject.subjectName}</span>
          <span className="block text-[11px] text-muted-foreground">
            {subject.rawScore !== undefined && `${subject.rawScore} / ${subject.maxScore}`}
            {note && ` · ${note}`}
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-2">
          {subject.resultId && !editing && (
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="ep-btn-outline inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium"
              title="Correct this score"
            >
              <PencilLine className="h-3 w-3" /> Correct
            </button>
          )}
          <span className={cn("rounded-md px-2 py-0.5 text-sm font-semibold tabular-nums", gradeTone(subject.grade))}>{subject.grade}</span>
        </span>
      </div>

      {editing && (
        <form onSubmit={save} className="mt-2 border-t pt-2">
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
              Score
              <input
                type="number"
                inputMode="decimal"
                step="any"
                min={0}
                value={raw}
                onChange={(e) => setRaw(e.target.value)}
                className="w-20 rounded-md border bg-background px-2 py-1 text-sm text-foreground"
                autoFocus
              />
            </label>
            <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
              out of
              <input
                type="number"
                inputMode="decimal"
                step="any"
                min={1}
                value={max}
                onChange={(e) => setMax(e.target.value)}
                className="w-20 rounded-md border bg-background px-2 py-1 text-sm text-foreground"
              />
            </label>
            <button type="submit" disabled={saving} className="ep-btn inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium disabled:opacity-60">
              {saving && <Loader2 className="h-3 w-3 animate-spin" />} Save
            </button>
            <button type="button" onClick={() => setEditing(false)} className="rounded-full px-2 py-1 text-xs text-muted-foreground hover:text-foreground">
              Cancel
            </button>
          </div>
          <p className={cn("mt-1 text-[11px]", error ? "text-destructive" : "text-muted-foreground")}>
            {error || "The grade, aggregate and positions update straight away."}
          </p>
        </form>
      )}
    </li>
  );
}

function StudentGrades({ student, onCorrected }: { student: MockClassResultStudent; onCorrected: () => Promise<void> }) {
  return (
    <div className="grid gap-4 border-t bg-muted/30 px-5 py-4 md:grid-cols-2">
      <div>
        <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Core subjects</h4>
        <ul className="mt-2 space-y-2">
          {student.core.map((s) => (
            <GradeTile key={s.subjectId} subject={s} onCorrected={onCorrected} />
          ))}
        </ul>
      </div>
      <div>
        <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Elective subjects</h4>
        <ul className="mt-2 space-y-2">
          {student.eligible.map((s) => (
            <GradeTile key={s.subjectId} subject={s} note={s.selected ? "Counted" : "Not counted"} onCorrected={onCorrected} />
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

  const load = useCallback(
    () =>
      getMockClassResults(mockId, classId)
        .then(setResults)
        .catch((err) =>
          setError(
            errorStatus(err) === 409
              ? "Results for this class are not ready yet. They open once every subject's scores are entered."
              : errorMessage(err, "Failed to load results."),
          ),
        ),
    [mockId, classId],
  );

  useEffect(() => {
    if (mockId && classId) void load();
  }, [load, mockId, classId]);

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
      <p className="mt-1 text-muted-foreground">
        Open a student to see their grade in every subject, or correct a score. Lower aggregates are better.
      </p>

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
              {isOpen && <StudentGrades student={st} onCorrected={load} />}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
