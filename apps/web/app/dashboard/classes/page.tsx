"use client";

import { useEffect, useState } from "react";
import { getSchoolClasses } from "@/services/classes.service";
import { getSubjects } from "@/services/subjects.service";
import {
  getClassSubjects,
  assignSubjectToClass,
} from "@/services/class-subjects.service";
import api from "@/lib/axios";

interface SchoolClass {
  id: string;
  level: string;
}

interface Subject {
  id: string;
  name: string;
}

interface ClassSubjectAssignment {
  id: string;
  subjectId: string;
  subject: {
    id: string;
    name: string;
  };
}

export default function ClassesPage() {
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [loading, setLoading] = useState(true);

  const [showForm, setShowForm] = useState(false);
  const [level, setLevel] = useState("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");

  // All subjects in the school, for the assignment dropdown.
  const [subjects, setSubjects] = useState<Subject[]>([]);

  // Class-subject management for the currently selected class.
  const [selectedClassId, setSelectedClassId] =
    useState<string | null>(null);

  const [assignedSubjects, setAssignedSubjects] =
    useState<ClassSubjectAssignment[]>([]);

  const [loadingAssigned, setLoadingAssigned] =
    useState(false);

  const [assignedError, setAssignedError] =
    useState("");

  const [selectedSubjectId, setSelectedSubjectId] =
    useState("");

  const [assigning, setAssigning] =
    useState(false);

  const [assignError, setAssignError] =
    useState("");

  const [assignSuccess, setAssignSuccess] =
    useState("");

  async function loadClasses() {
    try {
      const data = await getSchoolClasses();
      setClasses(data);
    } catch (error) {
      console.error("Failed to load classes:", error);
    } finally {
      setLoading(false);
    }
  }

  async function loadSubjects() {
    try {
      const data = await getSubjects();
      setSubjects(data);
    } catch (error) {
      console.error("Failed to load subjects:", error);
    }
  }

  useEffect(() => {
    loadClasses();
    loadSubjects();
  }, []);

  async function loadAssignedSubjects(
    classId: string,
    isCancelled?: () => boolean,
  ) {
    setLoadingAssigned(true);
    setAssignedError("");

    try {
      const data = await getClassSubjects(classId);

      if (!isCancelled?.()) {
        setAssignedSubjects(data);
      }
    } catch (err: any) {
      if (!isCancelled?.()) {
        setAssignedError(
          err.response?.data?.message ||
            "Failed to load subjects for this class.",
        );
      }
    } finally {
      if (!isCancelled?.()) {
        setLoadingAssigned(false);
      }
    }
  }

  useEffect(() => {
    if (!selectedClassId) {
      return;
    }

    let cancelled = false;

    loadAssignedSubjects(
      selectedClassId,
      () => cancelled,
    );

    return () => {
      cancelled = true;
    };
  }, [selectedClassId]);

  async function handleCreateClass(
    e: React.FormEvent,
  ) {
    e.preventDefault();

    if (!level.trim()) {
      setError("Please enter a class name.");
      return;
    }

    setCreating(true);
    setError("");

    try {
      await api.post("/classes", {
        level: level.trim(),
      });

      setLevel("");
      setShowForm(false);

      await loadClasses();
    } catch (error) {
      console.error(
        "Failed to create class:",
        error,
      );

      setError(
        "Failed to create class. Please try again.",
      );
    } finally {
      setCreating(false);
    }
  }

  async function handleAssignSubject(
    e: React.FormEvent,
  ) {
    e.preventDefault();

    if (!selectedClassId) {
      return;
    }

    if (!selectedSubjectId) {
      setAssignError("Please select a subject.");
      return;
    }

    setAssigning(true);
    setAssignError("");
    setAssignSuccess("");

    try {
      await assignSubjectToClass({
        classId: selectedClassId,
        subjectId: selectedSubjectId,
      });

      setAssignSuccess(
        "Subject assigned successfully.",
      );

      setSelectedSubjectId("");

      await loadAssignedSubjects(selectedClassId);
    } catch (err: any) {
      setAssignError(
        err.response?.data?.message ||
          "Failed to assign subject. Please try again.",
      );
    } finally {
      setAssigning(false);
    }
  }

  const selectedClass =
    classes.find(
      (schoolClass) => schoolClass.id === selectedClassId,
    ) ?? null;

  const assignedSubjectIds = new Set(
    assignedSubjects.map(
      (assignment) => assignment.subjectId,
    ),
  );

  const unassignedSubjects = subjects.filter(
    (subject) => !assignedSubjectIds.has(subject.id),
  );

  return (
    <main className="p-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">
            Classes
          </h1>

          <p className="mt-1 text-gray-500">
            Manage classes in your school.
          </p>
        </div>

        <button
          onClick={() => {
            setShowForm(true);
            setError("");
          }}
          className="rounded-md bg-black px-4 py-2 text-white"
        >
          Add Class
        </button>
      </div>

      {showForm && (
        <div className="mt-6 rounded-lg border bg-white p-6">
          <h2 className="text-xl font-semibold">
            Add Class
          </h2>

          <form
            onSubmit={handleCreateClass}
            className="mt-4 space-y-4"
          >
            <div>
              <label className="mb-1 block text-sm font-medium">
                Class Name
              </label>

              <input
                type="text"
                value={level}
                onChange={(e) =>
                  setLevel(e.target.value)
                }
                placeholder="e.g. JHS 1A"
                className="w-full rounded-md border p-2"
              />
            </div>

            {error && (
              <p className="text-sm text-red-500">
                {error}
              </p>
            )}

            <div className="flex gap-3">
              <button
                type="submit"
                disabled={creating}
                className="rounded-md bg-black px-4 py-2 text-white disabled:opacity-50"
              >
                {creating
                  ? "Creating..."
                  : "Create Class"}
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowForm(false);
                  setLevel("");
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

      <div className="mt-8 overflow-hidden rounded-lg border bg-white">
        {loading ? (
          <div className="p-6 text-gray-500">
            Loading classes...
          </div>
        ) : classes.length === 0 ? (
          <div className="p-6 text-gray-500">
            No classes have been added yet.
          </div>
        ) : (
          <table className="w-full">
            <thead className="border-b bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left">
                  Class
                </th>

                <th className="px-6 py-3 text-left">
                  Action
                </th>
              </tr>
            </thead>

            <tbody>
              {classes.map((schoolClass) => {

                const isSelected =
                  schoolClass.id === selectedClassId;

                return (
                  <tr
                    key={schoolClass.id}
                    className={`border-b last:border-b-0 ${
                      isSelected ? "bg-gray-50" : ""
                    }`}
                  >
                    <td className="px-6 py-4">
                      {schoolClass.level}
                    </td>

                    <td className="px-6 py-4">
                      <button
                        onClick={() => {
                          setSelectedClassId(
                            schoolClass.id,
                          );
                          setSelectedSubjectId("");
                          setAssignError("");
                          setAssignSuccess("");
                        }}
                        className={`rounded-md border px-3 py-1 text-sm ${
                          isSelected
                            ? "border-black font-medium"
                            : ""
                        }`}
                      >
                        {isSelected
                          ? "Managing Subjects"
                          : "Manage Subjects"}
                      </button>
                    </td>
                  </tr>
                );

              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Class-subject management panel */}
      {selectedClass && (
        <div className="mt-8 rounded-lg border bg-white p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold">
              Subjects for {selectedClass.level}
            </h2>

            <button
              onClick={() => {
                setSelectedClassId(null);
                setAssignedSubjects([]);
                setAssignError("");
                setAssignSuccess("");
              }}
              className="rounded-md border px-3 py-1 text-sm"
            >
              Close
            </button>
          </div>

          {loadingAssigned ? (
            <p className="mt-4 text-sm text-gray-500">
              Loading assigned subjects...
            </p>
          ) : assignedError ? (
            <p className="mt-4 text-sm text-red-500">
              {assignedError}
            </p>
          ) : assignedSubjects.length === 0 ? (
            <p className="mt-4 text-sm text-gray-500">
              No subjects have been assigned to this
              class yet.
            </p>
          ) : (
            <ul className="mt-4 flex flex-wrap gap-2">
              {assignedSubjects.map((assignment) => (
                <li
                  key={assignment.id}
                  className="rounded-full bg-gray-100 px-3 py-1 text-sm"
                >
                  {assignment.subject.name}
                </li>
              ))}
            </ul>
          )}

          <div className="mt-6 border-t pt-6">
            <h3 className="text-sm font-medium">
              Assign a subject to this class
            </h3>

            {subjects.length === 0 ? (
              <p className="mt-2 text-sm text-gray-500">
                No subjects have been created yet. Add
                subjects on the Subjects page first.
              </p>
            ) : unassignedSubjects.length === 0 ? (
              <p className="mt-2 text-sm text-gray-500">
                All subjects have already been assigned
                to this class.
              </p>
            ) : (
              <form
                onSubmit={handleAssignSubject}
                className="mt-3 flex flex-wrap items-start gap-3"
              >
                <select
                  value={selectedSubjectId}
                  onChange={(e) =>
                    setSelectedSubjectId(e.target.value)
                  }
                  className="rounded-md border p-2"
                >
                  <option value="">
                    Select a subject
                  </option>

                  {unassignedSubjects.map((subject) => (
                    <option
                      key={subject.id}
                      value={subject.id}
                    >
                      {subject.name}
                    </option>
                  ))}
                </select>

                <button
                  type="submit"
                  disabled={assigning}
                  className="rounded-md bg-black px-4 py-2 text-sm text-white disabled:opacity-50"
                >
                  {assigning
                    ? "Assigning..."
                    : "Assign Subject"}
                </button>
              </form>
            )}

            {assignError && (
              <p className="mt-2 text-sm text-red-500">
                {assignError}
              </p>
            )}

            {assignSuccess && (
              <p className="mt-2 text-sm text-green-600">
                {assignSuccess}
              </p>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
