"use client";
import { errorMessage } from "@/lib/errors";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Download, KeyRound, Loader2, Search, X } from "lucide-react";

import { getClassDetails } from "@/services/classes.service";
import { getSubjects } from "@/services/subjects.service";
import { assignSubjectToClass, removeSubjectFromClass } from "@/services/class-subjects.service";
import { BeceSetup } from "@/components/admin/bece-setup";
import {
  createStudentsInClass,
  resetStudentPassword,
  updateStudentStatus,
  type NewStudentCredentials,
} from "@/services/students.service";
import { getAccount } from "@/services/account.service";
import { downloadRegisterPdf, type RegisterRow } from "@/lib/register-pdf";
import { useApp } from "@/components/providers/app-providers";
import { PageLoader } from "@/components/ui/page-loader";
import { cn } from "@/lib/utils";

interface Student {
  id: string;
  studentId: string;
  firstName: string;
  lastName: string;
  isActive: boolean;
}

interface ClassDetails {
  id: string;
  level: string;
  students: Student[];
  subjects: Array<{ id: string; name: string; teacher: { firstName: string; lastName: string } | null }>;
}

interface DraftRow {
  key: number;
  lastName: string;
  firstName: string;
}

const emptyRows = (start: number, n = 3): DraftRow[] =>
  Array.from({ length: n }, (_, i) => ({ key: start + i, lastName: "", firstName: "" }));

export default function ClassRegisterPage() {
  const params = useParams();
  const classId = params?.classId as string;
  const { notify } = useApp();

  const [details, setDetails] = useState<ClassDetails | null>(null);
  const [allSubjects, setAllSubjects] = useState<Array<{ id: string; name: string }>>([]);
  const [schoolName, setSchoolName] = useState("EduPulse");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [query, setQuery] = useState("");

  // Passwords are only known straight after they are created or reset, so
  // they are kept here (never stored) for printing.
  const [knownPasswords, setKnownPasswords] = useState<Record<string, string>>({});
  const [justAdded, setJustAdded] = useState<NewStudentCredentials[]>([]);

  // Add students
  // Arriving from "Create class" (?add=1) opens the add-students form straight
  // away. The page shows a loader until the class loads, so the server and
  // browser first renders match even though only the browser sees the URL.
  const [adding, setAdding] = useState(
    () => typeof window !== "undefined" && new URLSearchParams(window.location.search).has("add"),
  );
  const [rows, setRows] = useState<DraftRow[]>(emptyRows(0));
  const nextKey = useRef(3);
  const [saving, setSaving] = useState(false);
  const [addError, setAddError] = useState("");

  // Subjects
  const [editingSubjects, setEditingSubjects] = useState(false);
  const [subjectBusy, setSubjectBusy] = useState<string | null>(null);

  // Status / password dialogs
  const [statusTarget, setStatusTarget] = useState<Student | null>(null);
  const [resetTarget, setResetTarget] = useState<Student | null>(null);
  const [dialogBusy, setDialogBusy] = useState(false);
  const [dialogError, setDialogError] = useState("");
  const [exporting, setExporting] = useState(false);

  const load = useCallback(
    () =>
      getClassDetails(classId)
        .then(setDetails)
        .catch((err) => setLoadError(errorMessage(err, "Failed to load this class.")))
        .finally(() => setLoading(false)),
    [classId],
  );

  useEffect(() => {
    void load();
    getSubjects().then(setAllSubjects).catch(() => {});
    getAccount()
      .then((a) => a.school?.name && setSchoolName(a.school.name))
      .catch(() => {});
  }, [load]);

  function updateRow(key: number, field: "lastName" | "firstName", value: string) {
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, [field]: value } : r)));
  }

  function addRows(n = 1) {
    setRows((prev) => [...prev, ...emptyRows(nextKey.current, n)]);
    nextKey.current += n;
  }

  async function handleAddStudents(e: React.FormEvent) {
    e.preventDefault();
    const filled = rows.filter((r) => r.lastName.trim() || r.firstName.trim());
    if (!filled.length) {
      setAddError("Enter at least one student's surname and first name.");
      return;
    }
    if (filled.some((r) => !r.lastName.trim() || !r.firstName.trim())) {
      setAddError("Each student needs both a surname and a first name.");
      return;
    }
    setSaving(true);
    setAddError("");
    try {
      const { students } = await createStudentsInClass(
        classId,
        filled.map((r) => ({ firstName: r.firstName.trim(), lastName: r.lastName.trim() })),
      );
      setJustAdded(students);
      setKnownPasswords((prev) => ({ ...prev, ...Object.fromEntries(students.map((s) => [s.id, s.password])) }));
      notify(`${students.length} student${students.length === 1 ? "" : "s"} added to ${details?.level ?? "the class"}.`);
      setRows(emptyRows(nextKey.current));
      nextKey.current += 3;
      setAdding(false);
      await load();
    } catch (err) {
      setAddError(errorMessage(err, "Could not add the students. Please try again."));
    } finally {
      setSaving(false);
    }
  }

  async function toggleSubject(subjectId: string, offered: boolean) {
    setSubjectBusy(subjectId);
    try {
      if (offered) await removeSubjectFromClass(classId, subjectId);
      else await assignSubjectToClass({ classId, subjectId });
      await load();
    } catch (err) {
      notify(errorMessage(err, "Could not update the subjects."));
    } finally {
      setSubjectBusy(null);
    }
  }

  async function confirmStatus() {
    if (!statusTarget) return;
    setDialogBusy(true);
    setDialogError("");
    try {
      await updateStudentStatus(statusTarget.id, !statusTarget.isActive);
      notify(`${statusTarget.firstName} ${statusTarget.lastName} ${statusTarget.isActive ? "deactivated" : "reactivated"}.`);
      setStatusTarget(null);
      await load();
    } catch (err) {
      setDialogError(errorMessage(err, "Could not update this student."));
    } finally {
      setDialogBusy(false);
    }
  }

  async function confirmReset() {
    if (!resetTarget) return;
    setDialogBusy(true);
    setDialogError("");
    try {
      const result = await resetStudentPassword(resetTarget.id);
      setKnownPasswords((prev) => ({ ...prev, [result.id]: result.password }));
      notify(`New password for ${result.firstName}: ${result.password}`);
      setResetTarget(null);
    } catch (err) {
      setDialogError(errorMessage(err, "Could not reset the password."));
    } finally {
      setDialogBusy(false);
    }
  }

  async function exportPdf(onlyNew = false) {
    if (!details) return;
    setExporting(true);
    try {
      const source = onlyNew
        ? justAdded.map((s) => ({ ...s, isActive: true }))
        : details.students;
      const rowsForPdf: RegisterRow[] = source.map((s) => ({
        surname: s.lastName,
        firstName: s.firstName,
        studentId: s.studentId,
        password: knownPasswords[s.id],
        active: s.isActive,
      }));
      await downloadRegisterPdf({
        schoolName,
        className: details.level,
        rows: rowsForPdf,
        subtitle: onlyNew ? "new students" : undefined,
      });
    } catch {
      notify("Could not create the PDF. Please try again.");
    } finally {
      setExporting(false);
    }
  }

  if (loading) {
    return (
      <div className="p-4 sm:p-6 lg:p-8">
        <PageLoader label="Loading class…" />
      </div>
    );
  }

  if (!details) {
    return (
      <main className="p-4 sm:p-6 lg:p-8">
        <BackToClasses />
        <p className="mt-6 text-destructive">{loadError || "Class not found."}</p>
      </main>
    );
  }

  const offeredIds = new Set(details.subjects.map((s) => s.id));
  const active = details.students.filter((s) => s.isActive).length;
  const q = query.trim().toLowerCase();
  const visible = q
    ? details.students.filter((s) =>
        `${s.lastName} ${s.firstName} ${s.studentId}`.toLowerCase().includes(q),
      )
    : details.students;

  return (
    <main className="p-4 sm:p-6 lg:p-8">
      <BackToClasses />

      <div className="mt-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">{details.level}</h1>
          <p className="mt-1 text-muted-foreground">
            {active} student{active === 1 ? "" : "s"} on roll
            {details.students.length > active && ` · ${details.students.length - active} inactive`}
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            onClick={() => exportPdf(false)}
            disabled={exporting || details.students.length === 0}
            className="ep-btn-outline inline-flex items-center gap-2 rounded-lg px-4 py-2 font-medium"
          >
            {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            Export register (PDF)
          </button>
          {!adding && (
            <button
              onClick={() => {
                setAdding(true);
                setAddError("");
              }}
              className="ep-btn rounded-lg px-5 py-2 font-medium"
            >
              Add students
            </button>
          )}
        </div>
      </div>

      {/* Subjects */}
      <section className="ep-card mt-6 p-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-semibold">Subjects offered</h2>
          <button
            onClick={() => setEditingSubjects((v) => !v)}
            className="ep-btn-outline rounded-full px-3.5 py-1 text-sm font-medium"
          >
            {editingSubjects ? "Done" : "Change subjects"}
          </button>
        </div>
        {editingSubjects ? (
          <>
            <p className="mt-1 text-sm text-muted-foreground">
              Tap a subject to add or remove it. Subjects with quizzes or mock results can&apos;t be removed.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {allSubjects.map((s) => {
                const on = offeredIds.has(s.id);
                return (
                  <button
                    key={s.id}
                    onClick={() => toggleSubject(s.id, on)}
                    disabled={subjectBusy !== null}
                    aria-pressed={on}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm transition-colors disabled:opacity-60",
                      on ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:border-primary/50 hover:bg-brand-soft/60",
                    )}
                  >
                    {subjectBusy === s.id && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    {s.name}
                  </button>
                );
              })}
            </div>
          </>
        ) : details.subjects.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">No subjects yet. Use “Change subjects” to choose them.</p>
        ) : (
          <ul className="mt-3 flex flex-wrap gap-2">
            {details.subjects.map((s) => (
              <li key={s.id} className="rounded-full bg-brand-soft px-3 py-1 text-sm text-brand-strong">
                {s.name}
                {s.teacher && (
                  <span className="text-muted-foreground"> · {s.teacher.firstName} {s.teacher.lastName}</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* BECE: which subjects count towards the mock aggregate. */}
      <section className="ep-card mt-6 p-5">
        <h2 className="font-semibold">BECE subjects</h2>
        <p className="mt-0.5 text-sm text-muted-foreground">
          Choose the four core subjects and the electives. A mock aggregate uses the four core grades plus the best two electives.
        </p>
        <BeceSetup classId={classId} subjectsKey={[...offeredIds].sort().join(",")} />
      </section>

      {/* Add students */}
      {adding && (
        <form onSubmit={handleAddStudents} className="ep-card ep-fade-up mt-6 p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold">Add students to {details.level}</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Each student gets a Student ID and a 5-digit password automatically. You can print them as a PDF afterwards.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setAdding(false)}
              aria-label="Close"
              className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="mt-5 grid grid-cols-[2rem_1fr_1fr] gap-x-3 gap-y-2 text-sm">
            <span />
            <span className="font-medium">Surname</span>
            <span className="font-medium">First name(s)</span>
            {rows.map((row, i) => (
              <div key={row.key} className="contents">
                <span className="self-center text-right text-muted-foreground">{i + 1}.</span>
                <input
                  value={row.lastName}
                  onChange={(e) => updateRow(row.key, "lastName", e.target.value)}
                  placeholder="e.g. Mensah"
                  className="rounded-lg border bg-card px-3 py-2"
                  autoFocus={i === 0}
                />
                <input
                  value={row.firstName}
                  onChange={(e) => updateRow(row.key, "firstName", e.target.value)}
                  onKeyDown={(e) => {
                    // Tab out of the last row adds another.
                    if (e.key === "Tab" && !e.shiftKey && i === rows.length - 1) addRows(1);
                  }}
                  placeholder="e.g. Ama"
                  className="rounded-lg border bg-card px-3 py-2"
                />
              </div>
            ))}
          </div>

          <button type="button" onClick={() => addRows(3)} className="ep-btn-outline mt-3 rounded-full px-3.5 py-1 text-sm font-medium">
            More rows
          </button>

          {addError && <p className="mt-4 text-sm text-destructive">{addError}</p>}

          <div className="mt-6 flex gap-3">
            <button type="submit" disabled={saving} className="ep-btn inline-flex items-center gap-2 rounded-lg px-5 py-2 font-medium disabled:opacity-60">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {saving ? "Adding…" : "Add to class"}
            </button>
            <button type="button" onClick={() => setAdding(false)} className="ep-btn-outline rounded-lg px-5 py-2 font-medium">
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* New logins */}
      {justAdded.length > 0 && (
        <section className="ep-fade-up mt-6 rounded-xl border border-amber-500/40 bg-amber-500/10 p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold">
                {justAdded.length} new student{justAdded.length === 1 ? "" : "s"} added
              </h2>
              <p className="mt-1 text-sm font-medium text-amber-800 dark:text-amber-300">
                Print or save these logins now. Passwords can&apos;t be shown again (you can reset one later).
              </p>
            </div>
            <div className="flex gap-2">
              <button onClick={() => exportPdf(true)} disabled={exporting} className="ep-btn inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium">
                <Download className="h-4 w-4" /> Download logins (PDF)
              </button>
              <button onClick={() => setJustAdded([])} className="ep-btn-outline rounded-lg px-4 py-2 text-sm font-medium">
                Done
              </button>
            </div>
          </div>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-muted-foreground">
                <tr>
                  <th className="py-1.5 pr-4 font-medium">Name</th>
                  <th className="py-1.5 pr-4 font-medium">Student ID</th>
                  <th className="py-1.5 font-medium">Password</th>
                </tr>
              </thead>
              <tbody>
                {justAdded.map((s) => (
                  <tr key={s.id} className="border-t border-amber-500/20">
                    <td className="py-2 pr-4">{s.lastName} {s.firstName}</td>
                    <td className="py-2 pr-4 font-mono font-semibold">{s.studentId}</td>
                    <td className="py-2 font-mono font-semibold">{s.password}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Register */}
      <section className="ep-card mt-6 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4">
          <h2 className="font-semibold">Class register</h2>
          {details.students.length > 8 && (
            <label className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Find a student"
                className="w-56 rounded-full border bg-card py-1.5 pl-9 pr-3 text-sm"
              />
            </label>
          )}
        </div>
        {details.students.length === 0 ? (
          <p className="p-6 text-muted-foreground">No students in this class yet. Use “Add students” to register them.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-left">
                <tr>
                  <th className="w-12 px-5 py-3 text-right font-medium">No.</th>
                  <th className="px-5 py-3 font-medium">Name</th>
                  <th className="px-5 py-3 font-medium">Student ID</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3" />
                </tr>
              </thead>
              <tbody>
                {visible.map((s) => (
                  <tr key={s.id} className={cn("ep-row border-t", !s.isActive && "text-muted-foreground")}>
                    <td className="px-5 py-3 text-right tabular-nums text-muted-foreground">
                      {details.students.indexOf(s) + 1}
                    </td>
                    <td className="px-5 py-3">
                      <span className="font-semibold uppercase tracking-wide">{s.lastName}</span> {s.firstName}
                    </td>
                    <td className="px-5 py-3 font-mono">{s.studentId}</td>
                    <td className="px-5 py-3">
                      <span
                        className={cn(
                          "rounded-full px-2.5 py-0.5 text-xs font-medium",
                          s.isActive ? "bg-brand-soft text-brand-strong" : "bg-muted text-muted-foreground",
                        )}
                      >
                        {s.isActive ? "Active" : "Inactive"}
                      </span>
                      {knownPasswords[s.id] && (
                        <span className="ml-2 font-mono text-xs text-amber-700 dark:text-amber-300">
                          pw {knownPasswords[s.id]}
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex justify-end gap-2">
                        <button
                          onClick={() => {
                            setResetTarget(s);
                            setDialogError("");
                          }}
                          className="ep-btn-outline inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium"
                        >
                          <KeyRound className="h-3.5 w-3.5" /> Reset password
                        </button>
                        <button
                          onClick={() => {
                            setStatusTarget(s);
                            setDialogError("");
                          }}
                          className={cn(
                            "rounded-full px-3 py-1 text-xs font-medium",
                            s.isActive ? "ep-btn-danger" : "ep-btn-outline",
                          )}
                        >
                          {s.isActive ? "Deactivate" : "Reactivate"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {(statusTarget || resetTarget) && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4 backdrop-blur-sm animate-in fade-in"
          onClick={() => {
            if (!dialogBusy) {
              setStatusTarget(null);
              setResetTarget(null);
            }
          }}
        >
          <div className="ep-fade-up w-full max-w-md rounded-2xl bg-card p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
            {resetTarget ? (
              <>
                <h3 className="text-lg font-semibold">Reset password?</h3>
                <p className="mt-2 text-sm text-muted-foreground">
                  <strong>{resetTarget.lastName} {resetTarget.firstName}</strong> ({resetTarget.studentId}) will get a new
                  5-digit password. Their old password will stop working.
                </p>
              </>
            ) : statusTarget ? (
              <>
                <h3 className="text-lg font-semibold">{statusTarget.isActive ? "Deactivate student?" : "Reactivate student?"}</h3>
                <p className="mt-2 text-sm text-muted-foreground">
                  {statusTarget.isActive
                    ? `${statusTarget.lastName} ${statusTarget.firstName} will no longer be able to sign in. Their results are kept.`
                    : `${statusTarget.lastName} ${statusTarget.firstName} will be able to sign in again.`}
                </p>
              </>
            ) : null}

            {dialogError && <p className="mt-3 text-sm text-destructive">{dialogError}</p>}

            <div className="mt-6 flex gap-3">
              <button
                onClick={resetTarget ? confirmReset : confirmStatus}
                disabled={dialogBusy}
                className={cn(
                  "inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium",
                  statusTarget?.isActive && !resetTarget ? "ep-btn-danger" : "ep-btn",
                )}
              >
                {dialogBusy && <Loader2 className="h-4 w-4 animate-spin" />}
                {resetTarget ? "Reset password" : statusTarget?.isActive ? "Deactivate" : "Reactivate"}
              </button>
              <button
                onClick={() => {
                  setStatusTarget(null);
                  setResetTarget(null);
                }}
                disabled={dialogBusy}
                className="ep-btn-outline rounded-lg px-4 py-2 text-sm font-medium"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

function BackToClasses() {
  return (
    <Link href="/dashboard/classes" className="ep-back">
      <ArrowLeft className="h-4 w-4" /> All classes
    </Link>
  );
}
