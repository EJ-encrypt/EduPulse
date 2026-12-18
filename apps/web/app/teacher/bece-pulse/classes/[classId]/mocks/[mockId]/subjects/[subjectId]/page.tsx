"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { getProfile } from "@/services/auth.service";
import {
  getTeacherClassMocks,
  getMockRoster,
  submitMockResults,
  type TeacherClassMock,
  type MockRoster,
  type MockRosterStudent,
} from "@/services/bece-pulse-teacher.service";
import { PageLoader } from "@/components/ui/page-loader";
import { useApp } from "@/components/providers/app-providers";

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

export default function TeacherMockScoreEntryPage() {
  const { notify } = useApp();
  const params = useParams();
  const classId = params?.classId as string;
  const mockId = params?.mockId as string;
  const subjectId = params?.subjectId as string;

  const [myTeacherId, setMyTeacherId] = useState<string | null>(null);
  const [className, setClassName] = useState("");
  const [mockMeta, setMockMeta] = useState<TeacherClassMock | null>(null);
  const [subjectName, setSubjectName] = useState("");
  const [roster, setRoster] = useState<MockRoster | null>(null);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [sharedMaxScore, setSharedMaxScore] = useState("");
  const [maxScoreWarning, setMaxScoreWarning] = useState("");

  const [rawScoreDrafts, setRawScoreDrafts] = useState<Record<string, string>>({});

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [submitSuccess, setSubmitSuccess] = useState(false);

  function isRowLocked(student: MockRosterStudent) {
    return (
      student.existingResult !== null &&
      student.existingResult.teacherId !== myTeacherId
    );
  }

  async function loadAll(isCancelled?: () => boolean) {

    setLoading(true);
    setLoadError("");

    try {

      const [profile, classMocks, rosterData] = await Promise.all([
        getProfile(),
        getTeacherClassMocks(classId),
        getMockRoster(mockId, classId, subjectId),
      ]);

      if (isCancelled?.()) {
        return;
      }

      setMyTeacherId(profile.id);
      setClassName(classMocks.className);

      const thisMock =
        classMocks.mocks.find((mock) => mock.mockId === mockId) ?? null;

      setMockMeta(thisMock);

      // Only the teacher's own subjects can be opened here (the roster
      // endpoint checks the assignment), so mySubjects always has it.
      const subject =
        thisMock?.mySubjects.find((s) => s.subjectId === subjectId);

      setSubjectName(subject?.subjectName ?? "");

      setRoster(rosterData);

      const drafts: Record<string, string> = {};

      rosterData.students.forEach((student) => {
        if (student.existingResult) {
          drafts[student.studentId] = String(Number(student.existingResult.rawScore));
        }
      });

      setRawScoreDrafts(drafts);

      const existingMaxScores = rosterData.students
        .map((student) => student.existingResult?.maxScore)
        .filter((value): value is string => value !== undefined)
        .map((value) => Number(value));

      if (existingMaxScores.length > 0) {

        const allSame = existingMaxScores.every(
          (value) => value === existingMaxScores[0],
        );

        if (allSame) {
          setSharedMaxScore(String(existingMaxScores[0]));
          setMaxScoreWarning("");
        } else {
          // Never silently pick one of the conflicting values — leave the
          // shared input blank and force the teacher to explicitly confirm
          // (which also naturally blocks submission until they do).
          setSharedMaxScore("");
          setMaxScoreWarning(
            "Existing results contain different maximum scores. Verify the Max Score before saving.",
          );
        }

      }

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

    if (!classId || !mockId || !subjectId) {
      return;
    }

    let cancelled = false;

    loadAll(() => cancelled);

    return () => {
      cancelled = true;
    };

  }, [classId, mockId, subjectId]);

  function handleRawScoreChange(studentId: string, value: string) {
    setRawScoreDrafts((prev) => ({ ...prev, [studentId]: value }));
    setSubmitSuccess(false);
  }

  function validateBeforeSubmit(): string | null {

    if (!roster) {
      return "Roster is not loaded yet.";
    }

    const maxScoreNum = Number(sharedMaxScore);

    if (sharedMaxScore.trim() === "" || Number.isNaN(maxScoreNum) || maxScoreNum <= 0) {
      return "Please enter a valid Max Score greater than 0.";
    }

    for (const student of roster.students) {

      if (isRowLocked(student)) {
        continue;
      }

      const raw = rawScoreDrafts[student.studentId];

      if (raw === undefined || raw.trim() === "") {
        continue;
      }

      const rawNum = Number(raw);

      if (Number.isNaN(rawNum) || rawNum < 0) {
        return `Please enter a valid, non-negative score for ${student.name}.`;
      }

      if (rawNum > maxScoreNum) {
        return `${student.name}'s score cannot exceed the Max Score.`;
      }

    }

    return null;

  }

  async function handleSubmit(e: React.FormEvent) {

    e.preventDefault();

    setSubmitError("");
    setSubmitSuccess(false);

    const validationError = validateBeforeSubmit();

    if (validationError) {
      setSubmitError(validationError);
      return;
    }

    if (!roster) {
      return;
    }

    const maxScoreNum = Number(sharedMaxScore);

    const results = roster.students
      .filter((student) => !isRowLocked(student))
      .map((student) => ({
        studentId: student.studentId,
        raw: rawScoreDrafts[student.studentId],
      }))
      .filter((entry) => entry.raw !== undefined && entry.raw.trim() !== "")
      .map((entry) => ({
        studentId: entry.studentId,
        rawScore: Number(entry.raw),
        maxScore: maxScoreNum,
      }));

    if (results.length === 0) {
      setSubmitError("Enter at least one score before saving.");
      return;
    }

    setSubmitting(true);

    try {

      await submitMockResults(mockId, classId, subjectId, results);

      setSubmitSuccess(true);
      notify("Scores saved.");

      await loadAll();

    } catch (err: any) {

      setSubmitError(
        err.response?.data?.message ||
          "Failed to save scores. Please try again.",
      );

    } finally {
      setSubmitting(false);
    }

  }

  if (loading) {
    return (
      <PageLoader label="Loading roster…" />
    );
  }

  if (loadError || !roster) {
    return (
      <p className="text-destructive">
        {loadError || "This Mock could not be found."}
      </p>
    );
  }

  const isInactive = mockMeta?.isActive === false;
  const isFinalized = roster.finalized;
  const canSubmit = !isFinalized && !isInactive;

  const enteredCount = roster.students.filter(
    (student) => student.existingResult !== null,
  ).length;

  const formattedDate = mockMeta ? formatDate(mockMeta.date) : null;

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
            {mockMeta
              ? `Mock ${mockMeta.mockNumber} · ${mockMeta.name}`
              : "Mock"}
          </h2>

          <StatusBadge
            label={isInactive ? "Inactive" : "Active"}
            tone={isInactive ? "gray" : "green"}
          />

          <StatusBadge
            label={isFinalized ? "Complete" : "Pending"}
            tone={isFinalized ? "green" : "gray"}
          />
        </div>

        {formattedDate && (
          <p className="mt-1 text-sm text-muted-foreground">
            {formattedDate}
          </p>
        )}

        <p className="mt-1 text-sm text-muted-foreground">
          Class: {className || classId}
        </p>

        <p className="text-sm text-muted-foreground">
          Subject: {subjectName || subjectId}
        </p>

        <p className="mt-2 text-sm text-muted-foreground">
          This subject: {enteredCount} of {roster.students.length} scores entered.
        </p>
      </div>

      {isFinalized && (
        <p className="mt-4 rounded-md border bg-card p-4 text-sm text-foreground">
          This Mock&apos;s results for this class have been finalized.
          Scores can no longer be edited by teachers — contact an
          Administrator for corrections.
        </p>
      )}

      {!isFinalized && isInactive && (
        <p className="mt-4 rounded-md border bg-card p-4 text-sm text-foreground">
          This Mock is inactive. Scores cannot be submitted until it is
          reactivated by an Administrator.
        </p>
      )}

      <form onSubmit={handleSubmit}>

        <div className="mt-6 ep-card p-6">

          <div>
            <label className="mb-1 block text-sm font-medium">
              Max Score
            </label>

            <input
              type="number"
              step="0.01"
              min="0"
              value={sharedMaxScore}
              onChange={(e) => {
                setSharedMaxScore(e.target.value);
                setSubmitSuccess(false);
              }}
              disabled={!canSubmit}
              placeholder="e.g. 100"
              className="w-32 rounded-md border p-2 text-sm disabled:opacity-50"
            />

            {maxScoreWarning && (
              <p className="mt-2 text-sm text-destructive">
                {maxScoreWarning}
              </p>
            )}
          </div>

          <div className="mt-6 overflow-x-auto">
            <table className="w-full">
              <thead className="border-b bg-muted/50">
                <tr>
                  <th className="px-4 py-2 text-left text-sm font-medium">
                    Student Name
                  </th>

                  <th className="px-4 py-2 text-left text-sm font-medium">
                    Student ID
                  </th>

                  <th className="px-4 py-2 text-left text-sm font-medium">
                    Raw Score
                  </th>

                  <th className="px-4 py-2 text-left text-sm font-medium">
                    EduPulse Grade
                  </th>

                  <th className="px-4 py-2 text-left text-sm font-medium">
                    Status
                  </th>
                </tr>
              </thead>

              <tbody>
                {roster.students.map((student) => {

                  const locked = isRowLocked(student);
                  const inputDisabled = !canSubmit || locked;

                  const status = isFinalized
                    ? "Finalized"
                    : locked
                      ? "Locked"
                      : student.existingResult
                        ? "Saved"
                        : "Not entered";

                  const draftValue = rawScoreDrafts[student.studentId] ?? "";

                  return (
                    <tr
                      key={student.studentId}
                      className="ep-row border-b last:border-b-0"
                    >
                      <td className="px-4 py-3 text-sm">
                        {student.name}
                      </td>

                      <td className="px-4 py-3 text-sm text-muted-foreground">
                        {student.studentCode ?? "—"}
                      </td>

                      <td className="px-4 py-3 text-sm">
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={draftValue}
                          onChange={(e) =>
                            handleRawScoreChange(student.studentId, e.target.value)
                          }
                          disabled={inputDisabled}
                          aria-label={`Raw score for ${student.name}`}
                          className="w-24 rounded-md border p-1 text-sm disabled:opacity-50"
                        />
                      </td>

                      <td className="px-4 py-3 text-sm">
                        {student.existingResult?.grade != null
                          ? `Grade ${student.existingResult.grade}`
                          : "—"}
                      </td>

                      <td className="px-4 py-3 text-sm">
                        {status}
                      </td>
                    </tr>
                  );

                })}
              </tbody>
            </table>
          </div>

          {canSubmit && (
            <div className="mt-4 flex items-center gap-3">
              <button
                type="submit"
                disabled={submitting}
                className="ep-btn rounded-lg px-5 py-2 font-medium text-sm disabled:opacity-50"
              >
                {submitting ? "Saving..." : "Save Scores"}
              </button>

              {submitSuccess && (
                <span className="text-sm text-brand-strong">
                  Scores saved successfully.
                </span>
              )}

              {submitError && (
                <span className="text-sm text-destructive">
                  {submitError}
                </span>
              )}
            </div>
          )}

        </div>

      </form>

    </div>
  );
}
