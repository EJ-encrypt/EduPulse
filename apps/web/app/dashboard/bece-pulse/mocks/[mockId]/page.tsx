"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";

import { getSchoolClasses } from "@/services/classes.service";
import {
  getMockDetail,
  setMockClasses,
  updateMockStatus,
  getBeceSubjectConfig,
  type MockDetail,
  type BeceSubjectConfigEntry,
} from "@/services/bece-pulse.service";
import { PageLoader } from "@/components/ui/page-loader";
import { useApp } from "@/components/providers/app-providers";

interface SchoolClass {
  id: string;
  level: string;
}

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

export default function BecePulseMockDetailPage() {
  const { notify } = useApp();
  const params = useParams();
  const mockId = params?.mockId as string;

  const [mock, setMock] = useState<MockDetail | null>(null);
  const [allClasses, setAllClasses] = useState<SchoolClass[]>([]);
  const [readinessByClassId, setReadinessByClassId] =
    useState<Record<string, boolean>>({});

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [selectedClassIds, setSelectedClassIds] = useState<string[]>([]);

  const [savingParticipation, setSavingParticipation] = useState(false);
  const [participationError, setParticipationError] = useState("");
  const [participationSuccess, setParticipationSuccess] = useState(false);

  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [statusError, setStatusError] = useState("");
  const [statusSuccess, setStatusSuccess] = useState(false);

  async function loadAll(isCancelled?: () => boolean) {
    setLoading(true);
    setLoadError("");

    try {
      const [classesData, mockData] = await Promise.all([
        getSchoolClasses(),
        getMockDetail(mockId),
      ]);

      if (isCancelled?.()) {
        return;
      }

      setAllClasses(classesData);
      setMock(mockData);
      setSelectedClassIds(mockData.classes.map((c) => c.classId));

      const participatingIds = new Set(
        mockData.classes.map((c) => c.classId),
      );

      // Readiness only matters for classes not already participating —
      // participating classes show Complete/Pending instead (§16).
      const classesNeedingReadiness = classesData.filter(
        (schoolClass: SchoolClass) => !participatingIds.has(schoolClass.id),
      );

      const readinessResults = await Promise.allSettled(
        classesNeedingReadiness.map((schoolClass: SchoolClass) =>
          getBeceSubjectConfig(schoolClass.id),
        ),
      );

      if (isCancelled?.()) {
        return;
      }

      const readiness: Record<string, boolean> = {};

      readinessResults.forEach((result, index) => {
        const classId = classesNeedingReadiness[index].id;

        if (result.status === "fulfilled") {
          const subjects: BeceSubjectConfigEntry[] =
            result.value.subjects ?? [];

          readiness[classId] = subjects.some(
            (entry) => entry.category !== null,
          );
        } else {
          readiness[classId] = false;
        }
      });

      setReadinessByClassId(readiness);
    } catch (err: any) {
      if (!isCancelled?.()) {
        setLoadError(
          err.response?.data?.message || "Failed to load this Mock.",
        );
      }
    } finally {
      if (!isCancelled?.()) {
        setLoading(false);
      }
    }
  }

  useEffect(() => {
    if (!mockId) {
      return;
    }

    let cancelled = false;

    loadAll(() => cancelled);

    return () => {
      cancelled = true;
    };
  }, [mockId]);

  function toggleClassSelection(classId: string) {
    setSelectedClassIds((prev) =>
      prev.includes(classId)
        ? prev.filter((id) => id !== classId)
        : [...prev, classId],
    );
    setParticipationSuccess(false);
  }

  async function handleSaveParticipation() {
    setSavingParticipation(true);
    setParticipationError("");
    setParticipationSuccess(false);

    try {
      await setMockClasses(mockId, selectedClassIds);
      await loadAll();
      setParticipationSuccess(true);
    } catch (err: any) {
      setParticipationError(
        err.response?.data?.message ||
          "Failed to save class participation. Please try again.",
      );

      // The save was rejected — nothing changed on the server, so revert
      // the checklist to the last known valid (persisted) state rather
      // than leaving an unsaved, now-misleading selection on screen.
      if (mock) {
        setSelectedClassIds(mock.classes.map((c) => c.classId));
      }
    } finally {
      setSavingParticipation(false);
    }
  }

  async function handleToggleStatus() {
    if (!mock) {
      return;
    }

    const confirmMessage = mock.isActive
      ? "Deactivate this Mock? It will remain visible in the Mock list but will be marked Inactive."
      : "Activate this Mock again?";

    if (!window.confirm(confirmMessage)) {
      return;
    }

    setUpdatingStatus(true);
    setStatusError("");
    setStatusSuccess(false);

    try {
      await updateMockStatus(mockId, !mock.isActive);
      await loadAll();
      setStatusSuccess(true);
      notify(mock.isActive ? "Mock closed." : "Mock opened.");
    } catch (err: any) {
      setStatusError(
        err.response?.data?.message ||
          "Failed to update this Mock's status. Please try again.",
      );
    } finally {
      setUpdatingStatus(false);
    }
  }

  if (loading) {
    return (
      <main className="p-4 sm:p-6 lg:p-8">
        <PageLoader label="Loading Mock…" />
      </main>
    );
  }

  if (loadError || !mock) {
    return (
      <main className="p-4 sm:p-6 lg:p-8">
        <Link href="/dashboard/bece-pulse/mocks" className="ep-back">
          <ArrowLeft className="h-4 w-4" /> All mocks
        </Link>
        <p className="mt-4 text-sm text-destructive">
          {loadError || "This Mock could not be found."}
        </p>
      </main>
    );
  }

  const participatingByClassId = new Map(
    mock.classes.map((c) => [c.classId, c]),
  );

  const completeCount = mock.classes.filter((c) => c.finalized).length;
  const totalParticipating = mock.classes.length;

  const formattedDate = formatDate(mock.date);

  return (
    <main className="p-4 sm:p-6 lg:p-8">
      <Link href="/dashboard/bece-pulse/mocks" className="ep-back">
        <ArrowLeft className="h-4 w-4" /> All mocks
      </Link>

      <div className="mt-4 flex items-center gap-3">
        <h1 className="text-3xl font-bold">
          Mock {mock.mockNumber} · {mock.name}
        </h1>

        <StatusBadge
          label={mock.isActive ? "Active" : "Inactive"}
          tone={mock.isActive ? "green" : "gray"}
        />
      </div>

      {formattedDate && (
        <p className="mt-1 text-muted-foreground">
          {formattedDate}
        </p>
      )}

      <section className="mt-6">
        <h2 className="text-lg font-semibold">Score entry</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          How far each teacher has got entering scores. A class&apos;s results open once every subject is in.
        </p>

        {mock.classes.length === 0 ? (
          <p className="ep-card mt-3 p-5 text-sm text-muted-foreground">
            No classes are taking this Mock yet. Choose them under Participating classes below.
          </p>
        ) : (
          <div className={`mt-3 grid gap-4 ${mock.classes.length > 1 ? "lg:grid-cols-2" : "max-w-3xl"}`}>
            {mock.classes.map((c) => {
              const subjectsDone = c.requiredSubjects.filter(
                (s) => s.totalStudents > 0 && s.submittedCount >= s.totalStudents,
              ).length;
              return (
                <article key={c.classId} className="ep-card flex flex-col overflow-hidden">
                  <div className="flex items-start justify-between gap-3 px-5 pt-5">
                    <div>
                      <h3 className="text-lg font-semibold">{c.className}</h3>
                      <p className="text-sm text-muted-foreground">
                        {subjectsDone} of {c.requiredSubjects.length} subjects entered · {c.totalStudents} students
                      </p>
                    </div>
                    <StatusBadge
                      label={c.finalized ? "Complete" : "In progress"}
                      tone={c.finalized ? "green" : "gray"}
                    />
                  </div>

                  <ul className="mt-3 divide-y px-5">
                    {c.requiredSubjects.map((s) => {
                      const percent = s.totalStudents ? Math.round((s.submittedCount / s.totalStudents) * 100) : 0;
                      const done = percent >= 100;
                      return (
                        <li key={s.subjectId} className="grid grid-cols-[minmax(0,1fr)_7rem] items-center gap-4 py-2.5 text-sm">
                          <span className="min-w-0">
                            <span className="block truncate font-medium">{s.subjectName}</span>
                            <span className="block truncate text-xs text-muted-foreground">
                              {s.teachers.length ? s.teachers.join(", ") : "No teacher assigned"}
                            </span>
                          </span>
                          <span>
                            <span className={`block text-right text-xs tabular-nums ${done ? "font-semibold text-brand-strong" : "text-muted-foreground"}`}>
                              {done ? "Done" : `${s.submittedCount} / ${s.totalStudents}`}
                            </span>
                            <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-muted">
                              <span
                                className={`block h-full rounded-full ${done ? "bg-brand" : percent > 0 ? "bg-amber-500" : "bg-muted"}`}
                                style={{ width: `${Math.max(percent, 0)}%` }}
                              />
                            </span>
                          </span>
                        </li>
                      );
                    })}
                  </ul>

                  <div className="mt-auto border-t px-5 py-3">
                    {c.finalized ? (
                      <Link
                        href={`/dashboard/bece-pulse/mocks/${mock.id}/classes/${c.classId}`}
                        className="group -mx-2 flex items-center justify-between rounded-lg px-2 py-1.5 transition-colors hover:bg-brand-soft/60"
                      >
                        <span className="text-sm font-semibold">Student results</span>
                        <ArrowRight className="h-5 w-5 text-muted-foreground transition-all group-hover:translate-x-1 group-hover:text-primary" />
                      </Link>
                    ) : (
                      <p className="py-1.5 text-sm text-muted-foreground">Results appear here when every subject is entered.</p>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <div className="mt-6 ep-card p-6">
        <h2 className="text-lg font-semibold">
          Participating classes
        </h2>

        <p className="mt-1 text-sm text-muted-foreground">
          {totalParticipating === 0
            ? "No classes are currently participating in this Mock."
            : `${completeCount} of ${totalParticipating} participating classes complete`}
        </p>

        <p className="mt-3 text-sm text-muted-foreground">
          Selecting a class saves its current BECE subject configuration
          with this Mock. Later changes to a class&apos;s BECE
          configuration will not affect Mocks it has already joined.
        </p>

        {allClasses.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">
            No classes have been added to this school yet.
          </p>
        ) : (
          <ul className="mt-4 divide-y rounded-lg border">
            {allClasses.map((schoolClass) => {

              const participation = participatingByClassId.get(
                schoolClass.id,
              );

              const isChecked = selectedClassIds.includes(schoolClass.id);

              return (
                <li
                  key={schoolClass.id}
                  className="flex items-center justify-between gap-4 px-4 py-3"
                >
                  <label className="flex items-center gap-3 text-sm font-medium">
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() =>
                        toggleClassSelection(schoolClass.id)
                      }
                    />
                    {schoolClass.level}
                  </label>

                  {participation ? (
                    <StatusBadge
                      label={participation.finalized ? "Complete" : "Pending"}
                      tone={participation.finalized ? "green" : "gray"}
                    />
                  ) : (
                    <StatusBadge
                      label={
                        readinessByClassId[schoolClass.id]
                          ? "Ready"
                          : "Not configured"
                      }
                      tone={
                        readinessByClassId[schoolClass.id] ? "green" : "gray"
                      }
                    />
                  )}
                </li>
              );

            })}
          </ul>
        )}

        <div className="mt-4 flex items-center gap-3">
          <button
            onClick={handleSaveParticipation}
            disabled={savingParticipation}
            className="ep-btn rounded-lg px-5 py-2 font-medium text-sm disabled:opacity-50"
          >
            {savingParticipation ? "Saving..." : "Save Participation"}
          </button>

          {participationSuccess && (
            <span className="text-sm text-brand-strong">
              Saved.
            </span>
          )}

          {participationError && (
            <span className="text-sm text-destructive">
              {participationError}
            </span>
          )}
        </div>
      </div>

      <div className="mt-6 ep-card p-6">
        <div className="flex items-center gap-3">
          <button
            onClick={handleToggleStatus}
            disabled={updatingStatus}
            className="ep-btn-outline rounded-lg px-4 py-2 font-medium text-sm disabled:opacity-50"
          >
            {updatingStatus
              ? "Please wait..."
              : mock.isActive
                ? "Deactivate Mock"
                : "Activate Mock"}
          </button>

          {statusSuccess && (
            <span className="text-sm text-brand-strong">
              Updated.
            </span>
          )}

          {statusError && (
            <span className="text-sm text-destructive">
              {statusError}
            </span>
          )}
        </div>
      </div>
    </main>
  );
}
