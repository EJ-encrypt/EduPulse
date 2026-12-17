"use client";

import { useEffect, useState } from "react";

import {
  getSchoolClasses,
  createClass,
  getClassDetails,
} from "@/services/classes.service";

import { getSubjects } from "@/services/subjects.service";

import {
  getClassSubjects,
  assignSubjectToClass,
} from "@/services/class-subjects.service";
import { useApp } from "@/components/providers/app-providers";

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

interface ClassDetailStudent {
  id: string;
  studentId: string;
  firstName: string;
  lastName: string;
}

interface ClassDetails {
  id: string;
  level: string;
  students: ClassDetailStudent[];
}

export default function ClassesPage() {
  const { notify } = useApp();
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [loading, setLoading] = useState(true);

  // Create class form
  const [showForm, setShowForm] = useState(false);
  const [level, setLevel] = useState("");
  const [selectedSubjectIds, setSelectedSubjectIds] =
    useState<string[]>([]);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");
  const [createSummary, setCreateSummary] = useState("");

  // The school's fixed subject catalog, for the creation checklist.
  const [subjects, setSubjects] = useState<Subject[]>([]);

  // Selected class detail workspace.
  const [selectedClassId, setSelectedClassId] =
    useState<string | null>(null);

  const [assignedSubjects, setAssignedSubjects] =
    useState<ClassSubjectAssignment[]>([]);

  const [classDetails, setClassDetails] =
    useState<ClassDetails | null>(null);

  const [loadingWorkspace, setLoadingWorkspace] =
    useState(false);

  const [workspaceError, setWorkspaceError] =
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

  async function loadClassWorkspace(
    classId: string,
    isCancelled?: () => boolean,
  ) {
    setLoadingWorkspace(true);
    setWorkspaceError("");

    try {
      const [subjectsData, detailsData] = await Promise.all([
        getClassSubjects(classId),
        getClassDetails(classId),
      ]);

      if (!isCancelled?.()) {
        setAssignedSubjects(subjectsData);
        setClassDetails(detailsData);
      }
    } catch (err: any) {
      if (!isCancelled?.()) {
        setWorkspaceError(
          err.response?.data?.message ||
            "Failed to load this class's details.",
        );
      }
    } finally {
      if (!isCancelled?.()) {
        setLoadingWorkspace(false);
      }
    }
  }

  useEffect(() => {
    if (!selectedClassId) {
      return;
    }

    let cancelled = false;

    loadClassWorkspace(
      selectedClassId,
      () => cancelled,
    );

    return () => {
      cancelled = true;
    };
  }, [selectedClassId]);

  function toggleSubjectSelection(subjectId: string) {
    setSelectedSubjectIds((prev) =>
      prev.includes(subjectId)
        ? prev.filter((id) => id !== subjectId)
        : [...prev, subjectId],
    );
  }

  function toggleClassSelection(classId: string) {
    if (selectedClassId === classId) {
      setSelectedClassId(null);
      setAssignedSubjects([]);
      setClassDetails(null);
      setWorkspaceError("");
    } else {
      setSelectedClassId(classId);
    }
  }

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
    setCreateSummary("");

    try {
      const newClass = await createClass({
        level: level.trim(),
      });
      notify(`Class ${newClass.level} created.`);

      let subjectsSummary = "";

      if (selectedSubjectIds.length > 0) {
        const results = await Promise.allSettled(
          selectedSubjectIds.map((subjectId) =>
            assignSubjectToClass({
              classId: newClass.id,
              subjectId,
            }),
          ),
        );

        let assigned = 0;
        let alreadyExisted = 0;
        let failed = 0;

        results.forEach((result) => {
          if (result.status === "fulfilled") {
            assigned++;
            return;
          }

          const status = result.reason?.response?.status;

          if (status === 409) {
            alreadyExisted++;
          } else {
            failed++;
          }
        });

        const parts = [
          `${assigned} of ${selectedSubjectIds.length} subject${
            selectedSubjectIds.length === 1 ? "" : "s"
          } assigned`,
        ];

        if (alreadyExisted > 0) {
          parts.push(`${alreadyExisted} already existed`);
        }

        if (failed > 0) {
          parts.push(`${failed} failed`);
        }

        subjectsSummary = parts.join(", ");
      }

      setCreateSummary(
        `Class "${newClass.level}" created successfully.` +
          (subjectsSummary ? ` ${subjectsSummary}.` : ""),
      );

      setLevel("");
      setSelectedSubjectIds([]);
      setShowForm(false);

      await loadClasses();
    } catch (err: any) {
      setError(
        err.response?.data?.message ||
          "Failed to create class. Please try again.",
      );
    } finally {
      setCreating(false);
    }
  }

  const selectedClass =
    classes.find(
      (schoolClass) => schoolClass.id === selectedClassId,
    ) ?? null;

  return (
    <main className="p-4 sm:p-6 lg:p-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">
            Classes
          </h1>

          <p className="mt-1 text-muted-foreground">
            Set up classes and the subjects they offer.
          </p>
        </div>

        <button
          onClick={() => {
            setShowForm(true);
            setError("");
            setCreateSummary("");
          }}
          className="rounded-md ep-btn px-4 py-2"
        >
          + Create Class
        </button>
      </div>

      {createSummary && (
        <p className="mt-6 text-sm text-brand-strong">
          {createSummary}
        </p>
      )}

      {showForm && (
        <div className="mt-6 ep-card p-6">
          <h2 className="text-xl font-semibold">
            Create Class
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

            <div>
              <label className="mb-1 block text-sm font-medium">
                Subjects Offered
              </label>

              {subjects.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No subjects are available for this
                  school yet.
                </p>
              ) : (
                <div className="max-h-48 space-y-1 overflow-y-auto rounded-md border p-2">
                  {subjects.map((subject) => (
                    <label
                      key={subject.id}
                      className="flex items-center gap-2 rounded px-1 py-1 text-sm hover:bg-muted"
                    >
                      <input
                        type="checkbox"
                        checked={selectedSubjectIds.includes(
                          subject.id,
                        )}
                        onChange={() =>
                          toggleSubjectSelection(
                            subject.id,
                          )
                        }
                      />
                      {subject.name}
                    </label>
                  ))}
                </div>
              )}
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
                  : "Create Class"}
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowForm(false);
                  setLevel("");
                  setSelectedSubjectIds([]);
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

      <div className="mt-8 overflow-hidden ep-card">
        {loading ? (
          <div className="p-6 text-muted-foreground">
            Loading classes...
          </div>
        ) : classes.length === 0 ? (
          <div className="p-6 text-muted-foreground">
            No classes have been added yet.
          </div>
        ) : (
          <table className="w-full">
            <thead className="border-b bg-muted/50">
              <tr>
                <th className="px-6 py-3 text-left">
                  Class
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
                    onClick={() =>
                      toggleClassSelection(schoolClass.id)
                    }
                    className={`cursor-pointer border-b last:border-b-0 hover:bg-muted ${
                      isSelected ? "bg-muted/50 font-medium" : ""
                    }`}
                  >
                    <td className="px-6 py-4">
                      {schoolClass.level}
                    </td>
                  </tr>
                );

              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Class detail workspace */}
      {selectedClass && (
        <div className="mt-8 ep-card p-6">
          <div>
            <h2 className="text-xl font-semibold">
              {selectedClass.level}
            </h2>

            {classDetails && (
              <p className="mt-1 text-sm text-muted-foreground">
                {classDetails.students.length} student
                {classDetails.students.length === 1
                  ? ""
                  : "s"}
              </p>
            )}
          </div>

          {loadingWorkspace ? (
            <p className="mt-4 text-sm text-muted-foreground">
              Loading class details...
            </p>
          ) : workspaceError ? (
            <p className="mt-4 text-sm text-destructive">
              {workspaceError}
            </p>
          ) : (
            <>
              <div className="mt-6">
                <h3 className="text-sm font-semibold">
                  Subjects
                </h3>

                {assignedSubjects.length === 0 ? (
                  <p className="mt-2 text-sm text-muted-foreground">
                    No subjects have been assigned to
                    this class yet.
                  </p>
                ) : (
                  <ul className="mt-2 flex flex-wrap gap-2">
                    {assignedSubjects.map((assignment) => (
                      <li
                        key={assignment.id}
                        className="rounded-full bg-muted px-3 py-1 text-sm"
                      >
                        {assignment.subject.name}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="mt-6 border-t pt-6">
                <h3 className="text-sm font-semibold">
                  Students
                </h3>

                {!classDetails ||
                classDetails.students.length === 0 ? (
                  <p className="mt-2 text-sm text-muted-foreground">
                    No students are enrolled in this
                    class yet.
                  </p>
                ) : (
                  <ul className="mt-2 divide-y">
                    {classDetails.students.map((student) => (
                      <li
                        key={student.id}
                        className="flex items-center justify-between py-2 text-sm"
                      >
                        <span>
                          {student.firstName}{" "}
                          {student.lastName}
                        </span>

                        <span className="text-muted-foreground">
                          {student.studentId}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </main>
  );
}
