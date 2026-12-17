"use client";

import { useEffect, useState } from "react";
import { getSchoolStudents } from "@/services/schools.service";
import {
  createStudent,
  updateStudentStatus,
} from "@/services/students.service";
import { getSchoolClasses } from "@/services/classes.service";
import { useApp } from "@/components/providers/app-providers";

interface Student {
  id: string;
  studentId: string;
  name: string;
  class: string | null;
  isActive: boolean;
}

interface SchoolClass {
  id: string;
  level: string;
}

interface CreatedStudent {
  studentId: string;
  password: string;
  firstName: string;
  lastName: string;
}

export default function StudentsPage() {
  const { notify } = useApp();
  const [students, setStudents] =
    useState<Student[]>([]);

  const [classes, setClasses] =
    useState<SchoolClass[]>([]);

  const [loading, setLoading] =
    useState(true);

  const [showForm, setShowForm] =
    useState(false);

  const [firstName, setFirstName] =
    useState("");

  const [lastName, setLastName] =
    useState("");

  const [classId, setClassId] =
    useState("");

  const [creating, setCreating] =
    useState(false);

  const [error, setError] =
    useState("");

  const [createdStudent, setCreatedStudent] =
    useState<CreatedStudent | null>(null);

  // Deactivate / reactivate confirmation
  const [statusTarget, setStatusTarget] =
    useState<Student | null>(null);

  const [updatingStatus, setUpdatingStatus] =
    useState(false);

  const [statusError, setStatusError] =
    useState("");

  const [statusSuccess, setStatusSuccess] =
    useState("");

  async function loadStudents() {
    try {
      const data =
        await getSchoolStudents();

      setStudents(data);
    } catch (error) {
      console.error(
        "Failed to load students:",
        error,
      );
    } finally {
      setLoading(false);
    }
  }

  async function loadClasses() {
    try {
      const data =
        await getSchoolClasses();

      setClasses(data);
    } catch (error) {
      console.error(
        "Failed to load classes:",
        error,
      );
    }
  }

  useEffect(() => {
    loadStudents();
    loadClasses();
  }, []);

  async function handleCreateStudent(
    e: React.FormEvent,
  ) {
    e.preventDefault();

    if (!firstName.trim()) {
      setError(
        "Please enter the student's first name.",
      );
      return;
    }

    if (!lastName.trim()) {
      setError(
        "Please enter the student's last name.",
      );
      return;
    }

    if (!classId) {
      setError(
        "Please select a class.",
      );
      return;
    }

    setCreating(true);
    setError("");

    try {
      const data = await createStudent({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        classId,
      });
      notify(`${data.student.firstName} ${data.student.lastName} added.`);

      setCreatedStudent({
  studentId: data.credentials.studentId,
  password: data.credentials.password,
  firstName: data.student.firstName,
  lastName: data.student.lastName,
});

      setFirstName("");
      setLastName("");
      setClassId("");

      await loadStudents();
    } catch (error) {
      console.error(
        "Failed to create student:",
        error,
      );

      setError(
        "Failed to create student. Please try again.",
      );
    } finally {
      setCreating(false);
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
      await updateStudentStatus(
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

      await loadStudents();
    } catch (err: any) {
      setStatusError(
        err.response?.data?.message ||
          "Failed to update this student's status. Please try again.",
      );
    } finally {
      setUpdatingStatus(false);
    }
  }

  return (
    <main className="p-4 sm:p-6 lg:p-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">
            Students
          </h1>

          <p className="mt-1 text-muted-foreground">
            Manage students in your school.
          </p>
        </div>

        <button
          onClick={() => {
            setShowForm(true);
            setError("");
            setCreatedStudent(null);
          }}
          className="rounded-md ep-btn px-4 py-2"
        >
          Add Student
        </button>
      </div>

      {showForm && (
        <div className="mt-6 ep-card p-6">
          <h2 className="text-xl font-semibold">
            Add Student
          </h2>

          <p className="mt-1 text-sm text-muted-foreground">
            Student ID and password will be generated
            automatically.
          </p>

          <form
            onSubmit={handleCreateStudent}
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
                Class
              </label>

              <select
                value={classId}
                onChange={(e) =>
                  setClassId(e.target.value)
                }
                className="w-full rounded-md border p-2"
              >
                <option value="">
                  Select a class
                </option>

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

            {error && (
              <p className="text-sm text-destructive">
                {error}
              </p>
            )}

            <div className="flex gap-3">
              <button
                type="submit"
                disabled={creating}
                className="rounded-md ep-btn px-4 py-2 disabled:opacity-50"
              >
                {creating
                  ? "Creating..."
                  : "Create Student"}
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowForm(false);
                  setFirstName("");
                  setLastName("");
                  setClassId("");
                  setError("");
                }}
                className="rounded-md border px-4 py-2"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {createdStudent && (
        <div className="mt-6 rounded-lg border border-primary/30 bg-brand-soft/60 p-6">
          <h2 className="text-xl font-semibold">
            Student Created Successfully
          </h2>

          <p className="mt-1 text-sm text-muted-foreground">
            Save these login credentials and provide
            them to the student.
          </p>

          <div className="mt-4 space-y-2">
            <p>
              <strong>Name:</strong>{" "}
              {createdStudent.firstName}{" "}
              {createdStudent.lastName}
            </p>

            <p>
              <strong>Student ID:</strong>{" "}
              {createdStudent.studentId}
            </p>

            <p>
              <strong>Password:</strong>{" "}
              {createdStudent.password}
            </p>
          </div>
        </div>
      )}

      {statusSuccess && (
        <p className="mt-6 text-sm text-brand-strong">
          {statusSuccess}
        </p>
      )}

      <div className="mt-8 overflow-hidden ep-card">
        {loading ? (
          <div className="p-6 text-muted-foreground">
            Loading students...
          </div>
        ) : students.length === 0 ? (
          <div className="p-6 text-muted-foreground">
            No students have been added yet.
          </div>
        ) : (
          <table className="w-full">
            <thead className="border-b bg-muted/50">
              <tr>
                <th className="px-6 py-3 text-left">
                  Student ID
                </th>

                <th className="px-6 py-3 text-left">
                  Name
                </th>

                <th className="px-6 py-3 text-left">
                  Class
                </th>

                <th className="px-6 py-3 text-left">
                  Status
                </th>
              </tr>
            </thead>

            <tbody>
              {students.map((student) => (
                <tr
                  key={student.id}
                  className="ep-row border-b last:border-b-0"
                >
                  <td className="px-6 py-4">
                    {student.studentId}
                  </td>

                  <td className="px-6 py-4">
                    {student.name}
                  </td>

                  <td className="px-6 py-4">
                    {student.class ??
                      "Not assigned"}
                  </td>

                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <span>
                        {student.isActive
                          ? "Active"
                          : "Inactive"}
                      </span>

                      <button
                        onClick={() => {
                          setStatusTarget(student);
                          setStatusError("");
                        }}
                        className="rounded-md border px-3 py-1 text-sm hover:bg-muted"
                      >
                        {student.isActive
                          ? "Deactivate"
                          : "Reactivate"}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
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
                ? "Deactivate student?"
                : "Reactivate student?"}
            </h3>

            <p className="mt-2 text-sm text-muted-foreground">
              {statusTarget.isActive ? (
                <>
                  <strong>{statusTarget.name}</strong>
                  &apos;s account will be disabled and
                  they will no longer be able to log in.
                  Their academic history — quiz results
                  and performance data — will be
                  preserved and is not deleted.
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
                className="rounded-md ep-btn px-4 py-2 text-sm disabled:opacity-50"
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
                className="rounded-md border px-4 py-2 text-sm disabled:opacity-50"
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