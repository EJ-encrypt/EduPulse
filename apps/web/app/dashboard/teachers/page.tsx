"use client";
import { errorMessage } from "@/lib/errors";

import { useEffect, useState } from "react";

import {
  createTeacher,
  getSchoolTeachers,
  updateTeacherStatus,
} from "@/services/teachers.service";
import { getSchoolClasses } from "@/services/classes.service";
import { getSubjects } from "@/services/subjects.service";
import { setTeacherAssignments } from "@/services/teaching-assignments.service";
import { useApp } from "@/components/providers/app-providers";

interface TeacherAssignment {
  classId: string;
  className: string;
  subjectId: string;
  subjectName: string;
}

interface Teacher {
  id: string;
  name: string;
  email: string;
  isActive: boolean;
  teachingAssignments: TeacherAssignment[];
}

function pairKey(classId: string, subjectId: string) {
  return `${classId}::${subjectId}`;
}

function groupAssignmentsByClass(
  assignments: TeacherAssignment[],
) {
  const groups: {
    classId: string;
    className: string;
    subjects: { subjectId: string; subjectName: string }[];
  }[] = [];

  for (const assignment of assignments) {
    let group = groups.find(
      (g) => g.classId === assignment.classId,
    );

    if (!group) {
      group = {
        classId: assignment.classId,
        className: assignment.className,
        subjects: [],
      };
      groups.push(group);
    }

    group.subjects.push({
      subjectId: assignment.subjectId,
      subjectName: assignment.subjectName,
    });
  }

  return groups;
}

interface SchoolClass {
  id: string;
  level: string;
}

interface Subject {
  id: string;
  name: string;
}

interface CreatedTeacherCredentials {
  name: string;
  email: string;
  temporaryPassword: string;
}

export default function TeachersPage() {
  const { notify } = useApp();
  const [teachers, setTeachers] =
    useState<Teacher[]>([]);

  const [classes, setClasses] =
    useState<SchoolClass[]>([]);

  const [subjects, setSubjects] =
    useState<Subject[]>([]);

  const [loading, setLoading] =
    useState(true);

  const [loadError, setLoadError] =
    useState("");

  // Deactivate / reactivate confirmation
  const [statusTarget, setStatusTarget] =
    useState<Teacher | null>(null);

  const [updatingStatus, setUpdatingStatus] =
    useState(false);

  const [statusError, setStatusError] =
    useState("");

  const [statusSuccess, setStatusSuccess] =
    useState("");

  // Create teacher form
  const [showCreateForm, setShowCreateForm] =
    useState(false);

  const [firstName, setFirstName] =
    useState("");

  const [lastName, setLastName] =
    useState("");

  const [email, setEmail] =
    useState("");

  const [creating, setCreating] =
    useState(false);

  const [createError, setCreateError] =
    useState("");

  const [createdCredentials, setCreatedCredentials] =
    useState<CreatedTeacherCredentials | null>(null);

  // Assign teacher form
  const [showAssignForm, setShowAssignForm] =
    useState(false);

  const [assignTeacherId, setAssignTeacherId] =
    useState("");

  const [selectedPairs, setSelectedPairs] =
    useState<Set<string>>(new Set());

  const [assigning, setAssigning] =
    useState(false);

  const [assignError, setAssignError] =
    useState("");

  const [assignSuccess, setAssignSuccess] =
    useState("");

  // State is set inside the promise callbacks, so calling this from the
  // effect below doesn't trigger an extra synchronous render.
  function loadAll() {
    return Promise.all([getSchoolTeachers(), getSchoolClasses(), getSubjects()])
      .then(([teachersData, classesData, subjectsData]) => {
        setTeachers(teachersData);
        setClasses(classesData);
        setSubjects(subjectsData);
      })
      .catch((err) => setLoadError(errorMessage(err, "Failed to load teachers.")))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    void loadAll();
  }, []);

  async function handleCreateTeacher(
    e: React.FormEvent,
  ) {
    e.preventDefault();

    if (!firstName.trim()) {
      setCreateError(
        "Please enter the teacher's first name.",
      );
      return;
    }

    if (!lastName.trim()) {
      setCreateError(
        "Please enter the teacher's last name.",
      );
      return;
    }

    if (!email.trim()) {
      setCreateError(
        "Please enter the teacher's email.",
      );
      return;
    }

    setCreating(true);
    setCreateError("");

    try {
      const data = await createTeacher({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim(),
      });
      notify(`${data.firstName} ${data.lastName} added.`);

      setCreatedCredentials({
        name: `${data.firstName} ${data.lastName}`,
        email: data.email,
        temporaryPassword: data.temporaryPassword,
      });

      setFirstName("");
      setLastName("");
      setEmail("");
      setShowCreateForm(false);

      await loadAll();
    } catch (err) {
      setCreateError(
        errorMessage(err, "Failed to create teacher. Please try again."),
      );
    } finally {
      setCreating(false);
    }
  }

  function togglePair(classId: string, subjectId: string) {
    setSelectedPairs((prev) => {
      const key = pairKey(classId, subjectId);
      const next = new Set(prev);

      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }

      return next;
    });
  }

  function existingKeys(teacherId: string) {
    const teacher = teachers.find((t) => t.id === teacherId);
    return new Set(
      (teacher?.teachingAssignments ?? []).map((a) => pairKey(a.classId, a.subjectId)),
    );
  }

  /** Picking a teacher ticks everything they already teach; untick to remove. */
  function handleSelectTeacher(teacherId: string) {
    setAssignTeacherId(teacherId);
    setSelectedPairs(existingKeys(teacherId));
    setAssignError("");
    setAssignSuccess("");
  }

  function openAssignments(teacherId = "") {
    setShowAssignForm(true);
    setShowCreateForm(false);
    if (teacherId) handleSelectTeacher(teacherId);
    else {
      setAssignTeacherId("");
      setSelectedPairs(new Set());
    }
    setAssignError("");
    setAssignSuccess("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleAssignTeacher(
    e: React.FormEvent,
  ) {
    e.preventDefault();

    if (!assignTeacherId) {
      setAssignError("Please select a teacher.");
      return;
    }

    setAssigning(true);
    setAssignError("");
    setAssignSuccess("");

    try {
      const result = await setTeacherAssignments(
        assignTeacherId,
        [...selectedPairs].map((key) => {
          const [classId, subjectId] = key.split("::");
          return { classId, subjectId };
        }),
      );
      const parts: string[] = [];
      if (result.added) parts.push(`${result.added} added`);
      if (result.removed) parts.push(`${result.removed} removed`);
      const name = teachers.find((t) => t.id === assignTeacherId)?.name ?? "Teacher";
      const message = parts.length ? `${name}: ${parts.join(", ")}.` : `No changes for ${name}.`;
      setAssignSuccess(message);
      notify(message);
      await loadAll();
    } catch (err) {
      setAssignError(
        errorMessage(err, "Could not save the assignments. Please try again."),
      );
    } finally {
      setAssigning(false);
    }
  }

  async function handleConfirmStatusChange() {
    if (!statusTarget) {
      return;
    }

    const nextIsActive = !statusTarget.isActive;

    setUpdatingStatus(true);
    setStatusError("");

    try {
      await updateTeacherStatus(
        statusTarget.id,
        nextIsActive,
      );

      setStatusSuccess(
        nextIsActive
          ? `${statusTarget.name} has been reactivated.`
          : `${statusTarget.name} has been deactivated.`,
      );

      setStatusTarget(null);
      notify(nextIsActive ? `${statusTarget.name} reactivated.` : `${statusTarget.name} deactivated.`);

      await loadAll();
    } catch (err) {
      setStatusError(
        errorMessage(err, "Failed to update this teacher's status. Please try again."),
      );
    } finally {
      setUpdatingStatus(false);
    }
  }

  const selectedTeacher =
    teachers.find(
      (teacher) => teacher.id === assignTeacherId,
    ) ?? null;

  const existingPairKeys = new Set(
    (selectedTeacher?.teachingAssignments ?? []).map(
      (assignment) =>
        pairKey(assignment.classId, assignment.subjectId),
    ),
  );
  const addedCount = [...selectedPairs].filter((k) => !existingPairKeys.has(k)).length;
  const removedCount = [...existingPairKeys].filter((k) => !selectedPairs.has(k)).length;

  return (
    <main className="p-4 sm:p-6 lg:p-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">
            Teachers
          </h1>

          <p className="mt-1 text-muted-foreground">
            Manage teachers in your school.
          </p>
        </div>

        <div className="flex gap-3">
          <button
            onClick={() => openAssignments()}
            className="ep-btn-outline rounded-lg px-5 py-2 font-medium"
          >
            Assign teacher
          </button>

          <button
            onClick={() => {
              setShowCreateForm(true);
              setShowAssignForm(false);
              setCreateError("");
              setCreatedCredentials(null);
            }}
            className="ep-btn rounded-lg px-5 py-2 font-medium"
          >
            Add teacher
          </button>
        </div>
      </div>

      {statusSuccess && (
        <p className="mt-6 text-sm text-brand-strong">
          {statusSuccess}
        </p>
      )}

      {/* Create Teacher form */}
      {showCreateForm && (
        <div className="mt-6 ep-card p-6">
          <h2 className="text-xl font-semibold">
            Add Teacher
          </h2>

          <p className="mt-1 text-sm text-muted-foreground">
            A temporary password will be generated
            automatically.
          </p>

          <form
            onSubmit={handleCreateTeacher}
            className="mt-5 space-y-4"
          >
            <div>
              <label className="mb-1 block text-sm font-medium">
                First Name
              </label>

              <input
                type="text"
                value={firstName}
                onChange={(e) =>
                  setFirstName(e.target.value)
                }
                placeholder="Enter first name"
                className="w-full rounded-md border p-2"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
                Last Name
              </label>

              <input
                type="text"
                value={lastName}
                onChange={(e) =>
                  setLastName(e.target.value)
                }
                placeholder="Enter last name"
                className="w-full rounded-md border p-2"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
                Email
              </label>

              <input
                type="email"
                value={email}
                onChange={(e) =>
                  setEmail(e.target.value)
                }
                placeholder="Enter email"
                className="w-full rounded-md border p-2"
              />
            </div>

            {createError && (
              <p className="text-sm text-destructive">
                {createError}
              </p>
            )}

            <div className="flex gap-3">
              <button
                type="submit"
                disabled={creating}
                className="ep-btn rounded-lg px-5 py-2 font-medium disabled:opacity-50"
              >
                {creating
                  ? "Creating..."
                  : "Create Teacher"}
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowCreateForm(false);
                  setFirstName("");
                  setLastName("");
                  setEmail("");
                  setCreateError("");
                }}
                className="ep-btn-outline rounded-lg font-medium px-4 py-2"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* One-time credentials panel */}
      {createdCredentials && (
        <div className="mt-6 rounded-lg border border-amber-500/40 bg-amber-500/10 p-6">
          <h2 className="text-xl font-semibold">
            Teacher Created Successfully
          </h2>

          <p className="mt-1 text-sm font-medium text-amber-700 dark:text-amber-300">
            Save this password now — it will not be
            shown again.
          </p>

          <div className="mt-4 space-y-2">
            <p>
              <strong>Name:</strong>{" "}
              {createdCredentials.name}
            </p>

            <p>
              <strong>Email:</strong>{" "}
              {createdCredentials.email}
            </p>

            <p>
              <strong>Temporary Password:</strong>{" "}
              {createdCredentials.temporaryPassword}
            </p>
          </div>

          <button
            onClick={() => setCreatedCredentials(null)}
            className="mt-4 ep-btn-outline rounded-lg font-medium px-4 py-2 text-sm"
          >
            I&apos;ve saved this — Dismiss
          </button>
        </div>
      )}

      {/* Assign Teacher form */}
      {showAssignForm && (
        <div className="mt-6 ep-card p-6">
          <h2 className="text-xl font-semibold">
            Assign or edit a teacher&apos;s classes
          </h2>

          <p className="mt-1 text-sm text-muted-foreground">
            Pick a teacher. What they already teach is
            ticked: tick to add a class and subject, untick
            to remove one. Their existing quizzes are kept.
          </p>

          <form
            onSubmit={handleAssignTeacher}
            className="mt-5 space-y-4"
          >
            <div>
              <label className="mb-1 block text-sm font-medium">
                Teacher
              </label>

              {teachers.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No teachers have been added yet.
                </p>
              ) : (
                <select
                  value={assignTeacherId}
                  onChange={(e) =>
                    handleSelectTeacher(e.target.value)
                  }
                  className="w-full rounded-md border p-2"
                >
                  <option value="">
                    Select a teacher
                  </option>

                  {teachers.map((teacher) => (
                    <option
                      key={teacher.id}
                      value={teacher.id}
                    >
                      {teacher.name}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
                Assignments
              </label>

              {classes.length === 0 ||
              subjects.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {classes.length === 0
                    ? "No classes have been created yet."
                    : "No subjects have been created yet."}
                </p>
              ) : (
                <div className="max-h-96 space-y-3 overflow-y-auto rounded-md border p-3">
                  {classes.map((schoolClass) => (
                    <div
                      key={schoolClass.id}
                      className="rounded-md border p-3"
                    >
                      <p className="text-sm font-semibold">
                        {schoolClass.level}
                      </p>

                      <div className="mt-2 flex flex-wrap gap-x-6 gap-y-1">
                        {subjects.map((subject) => {
                          const alreadyAssigned =
                            existingPairKeys.has(
                              pairKey(
                                schoolClass.id,
                                subject.id,
                              ),
                            );

                          const checked =
                            selectedPairs.has(
                              pairKey(
                                schoolClass.id,
                                subject.id,
                              ),
                            );

                          return (
                            <label
                              key={subject.id}
                              className={`flex items-center gap-2 text-sm ${
                                alreadyAssigned && !checked
                                  ? "text-destructive line-through"
                                  : ""
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                disabled={!assignTeacherId}
                                onChange={() =>
                                  togglePair(
                                    schoolClass.id,
                                    subject.id,
                                  )
                                }
                              />
                              {subject.name}
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {assignTeacherId && (addedCount > 0 || removedCount > 0) && (
                <p className="mt-2 text-sm text-muted-foreground">
                  {[
                    addedCount ? `${addedCount} to add` : "",
                    removedCount ? `${removedCount} to remove` : "",
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              )}
            </div>

            {assignError && (
              <p className="text-sm text-destructive">
                {assignError}
              </p>
            )}

            {assignSuccess && (
              <p className="text-sm text-brand-strong">
                {assignSuccess}
              </p>
            )}

            <div className="flex gap-3">
              <button
                type="submit"
                disabled={
                  assigning ||
                  !assignTeacherId ||
                  (addedCount === 0 && removedCount === 0)
                }
                className="ep-btn rounded-lg px-5 py-2 font-medium disabled:opacity-50"
              >
                {assigning
                  ? "Saving..."
                  : "Save assignments"}
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowAssignForm(false);
                  setAssignTeacherId("");
                  setSelectedPairs(new Set());
                  setAssignError("");
                  setAssignSuccess("");
                }}
                className="ep-btn-outline rounded-lg font-medium px-4 py-2"
              >
                Close
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Teacher list */}
      <div className="mt-8 overflow-hidden ep-card">
        {loading ? (
          <div className="p-6 text-muted-foreground">
            Loading teachers...
          </div>
        ) : loadError ? (
          <div className="p-6 text-destructive">
            {loadError}
          </div>
        ) : teachers.length === 0 ? (
          <div className="p-6 text-muted-foreground">
            No teachers have been added yet.
          </div>
        ) : (
          <table className="w-full">
            <thead className="border-b bg-muted/50">
              <tr>
                <th className="px-6 py-3 text-left">
                  Name
                </th>

                <th className="px-6 py-3 text-left">
                  Email
                </th>

                <th className="px-6 py-3 text-left">
                  Status
                </th>

                <th className="px-6 py-3 text-left">
                  Assignments
                </th>
              </tr>
            </thead>

            <tbody>
              {teachers.map((teacher) => {
                const assignmentGroups =
                  groupAssignmentsByClass(
                    teacher.teachingAssignments,
                  );

                return (
                  <tr
                    key={teacher.id}
                    className="ep-row border-b last:border-b-0"
                  >
                    <td className="px-6 py-4 align-top">
                      {teacher.name}
                    </td>

                    <td className="px-6 py-4 align-top">
                      {teacher.email}
                    </td>

                    <td className="px-6 py-4 align-top">
                      <div className="flex items-center gap-3">
                        <span>
                          {teacher.isActive
                            ? "Active"
                            : "Inactive"}
                        </span>

                        <button
                          onClick={() => {
                            setStatusTarget(teacher);
                            setStatusError("");
                          }}
                          className={`rounded-full px-3 py-1 text-sm ${
                            teacher.isActive
                              ? "ep-btn-danger"
                              : "ep-btn-outline"
                          }`}
                        >
                          {teacher.isActive
                            ? "Deactivate"
                            : "Reactivate"}
                        </button>
                      </div>
                    </td>

                    <td className="px-6 py-4 align-top">
                      <button
                        onClick={() => openAssignments(teacher.id)}
                        className="ep-btn-outline float-right ml-3 rounded-full px-3 py-1 text-xs font-medium"
                      >
                        Edit
                      </button>
                      {assignmentGroups.length === 0 ? (
                        "Not assigned"
                      ) : (
                        <div className="space-y-2">
                          {assignmentGroups.map(
                            (group) => (
                              <div key={group.classId}>
                                <p className="text-sm font-medium">
                                  {group.className}
                                </p>

                                <ul className="ml-4 list-inside list-disc text-sm text-muted-foreground">
                                  {group.subjects.map(
                                    (subject) => (
                                      <li
                                        key={
                                          subject.subjectId
                                        }
                                      >
                                        {
                                          subject.subjectName
                                        }
                                      </li>
                                    ),
                                  )}
                                </ul>
                              </div>
                            ),
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Deactivate / reactivate confirmation */}
      {statusTarget && (
        <div
          className="fixed inset-0 flex items-center justify-center bg-ink/50 p-4 backdrop-blur-sm animate-in fade-in"
          onClick={() => {
            if (!updatingStatus) {
              setStatusTarget(null);
            }
          }}
        >
          <div
            className="w-full max-w-md rounded-xl bg-card p-6 shadow-xl ep-fade-up"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-semibold">
              {statusTarget.isActive
                ? "Deactivate teacher?"
                : "Reactivate teacher?"}
            </h3>

            <p className="mt-2 text-sm text-muted-foreground">
              {statusTarget.isActive ? (
                <>
                  <strong>{statusTarget.name}</strong>
                  &apos;s account access will be disabled
                  and they will no longer be able to log
                  in. Their existing quizzes and quiz
                  history will be preserved and are not
                  deleted.
                </>
              ) : (
                <>
                  <strong>{statusTarget.name}</strong>
                  &apos;s account will be reactivated and
                  they will be able to log in again
                  immediately.
                </>
              )}
            </p>

            {statusError && (
              <p className="mt-3 text-sm text-destructive">
                {statusError}
              </p>
            )}

            <div className="mt-5 flex gap-3">
              <button
                onClick={handleConfirmStatusChange}
                disabled={updatingStatus}
                className={`rounded-lg px-4 py-2 text-sm font-medium disabled:opacity-50 ${
                  statusTarget.isActive ? "ep-btn-danger" : "ep-btn"
                }`}
              >
                {updatingStatus
                  ? "Please wait..."
                  : statusTarget.isActive
                    ? "Deactivate"
                    : "Reactivate"}
              </button>

              <button
                type="button"
                onClick={() => setStatusTarget(null)}
                disabled={updatingStatus}
                className="ep-btn-outline rounded-lg font-medium px-4 py-2 text-sm disabled:opacity-50"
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
