"use client";
import { errorMessage } from "@/lib/errors";

import { useEffect, useState } from "react";

import { getSubjects } from "@/services/subjects.service";
import { getSchoolClasses } from "@/services/classes.service";
import { getClassSubjects } from "@/services/class-subjects.service";
import { getSubjectPerformance } from "@/services/classes.service";
import {
  getSubjectTopics,
  createTopic,
  updateTopic,
  type Topic,
} from "@/services/topics.service";
import { useApp } from "@/components/providers/app-providers";

interface Subject {
  id: string;
  name: string;
}

interface SchoolClass {
  id: string;
  level: string;
}

interface QuizHistoryEntry {
  quizId: string;
  quizTitle: string;
  score: string;
  percentage: number;
  submittedAt: string;
}

interface StudentPerformance {
  studentId: string;
  studentCode: string;
  name: string;
  averagePercentage: number;
  quizzesTaken: number;
  quizHistory: QuizHistoryEntry[];
}

interface SubjectPerformance {
  classId: string;
  className: string;
  subjectId: string;
  subjectName: string;
  students: StudentPerformance[];
}

export default function SubjectsPage() {
  const { notify } = useApp();
  const [subjects, setSubjects] =
    useState<Subject[]>([]);

  const [allClasses, setAllClasses] =
    useState<SchoolClass[]>([]);

  const [loading, setLoading] =
    useState(true);

  const [loadError, setLoadError] =
    useState("");

  const [selectedSubjectId, setSelectedSubjectId] =
    useState("");

  const [compatibleClasses, setCompatibleClasses] =
    useState<SchoolClass[]>([]);

  const [loadingCompatibleClasses, setLoadingCompatibleClasses] =
    useState(false);

  const [selectedClassId, setSelectedClassId] =
    useState("");

  const [performance, setPerformance] =
    useState<SubjectPerformance | null>(null);

  const [loadingPerformance, setLoadingPerformance] =
    useState(false);

  const [performanceError, setPerformanceError] =
    useState("");

  // Topic management for the selected subject
  const [topics, setTopics] =
    useState<Topic[]>([]);

  const [loadingTopics, setLoadingTopics] =
    useState(false);

  const [topicsError, setTopicsError] =
    useState("");

  const [showAddTopicForm, setShowAddTopicForm] =
    useState(false);

  const [newTopicName, setNewTopicName] =
    useState("");

  const [creatingTopic, setCreatingTopic] =
    useState(false);

  const [createTopicError, setCreateTopicError] =
    useState("");

  const [editingTopicId, setEditingTopicId] =
    useState<string | null>(null);

  const [editingTopicName, setEditingTopicName] =
    useState("");

  const [savingTopicId, setSavingTopicId] =
    useState<string | null>(null);

  const [topicActionError, setTopicActionError] =
    useState("");

  useEffect(() => {
    Promise.all([getSubjects(), getSchoolClasses()])
      .then(([subjectsData, classesData]) => {
        setSubjects(subjectsData);
        setAllClasses(classesData);
      })
      .catch((err) => setLoadError(errorMessage(err, "Failed to load subjects and classes.")))
      .finally(() => setLoading(false));
  }, []);

  /** Picking a subject clears everything that depended on the old one. */
  function selectSubject(subjectId: string) {
    setSelectedSubjectId(subjectId);
    setCompatibleClasses([]);
    setLoadingCompatibleClasses(subjectId !== "");
    selectClass("");
    setTopics([]);
    setTopicsError("");
    setLoadingTopics(subjectId !== "");
    setShowAddTopicForm(false);
    setNewTopicName("");
    setCreateTopicError("");
    setEditingTopicId(null);
    setTopicActionError("");
  }

  function selectClass(classId: string) {
    setSelectedClassId(classId);
    setPerformance(null);
    setPerformanceError("");
    setLoadingPerformance(classId !== "");
  }

  // Classes that offer the selected subject.
  useEffect(() => {
    if (!selectedSubjectId) return;
    let cancelled = false;

    Promise.all(
      allClasses.map((schoolClass) =>
        getClassSubjects(schoolClass.id).then((assignments: Array<{ subjectId: string }>) =>
          assignments.some((assignment) => assignment.subjectId === selectedSubjectId) ? schoolClass : null,
        ),
      ),
    )
      .then((results) => {
        if (!cancelled) {
          setCompatibleClasses(results.filter((c): c is SchoolClass => c !== null));
        }
      })
      .catch((error: unknown) => console.error("Failed to load compatible classes:", error))
      .finally(() => !cancelled && setLoadingCompatibleClasses(false));

    return () => {
      cancelled = true;
    };
  }, [selectedSubjectId, allClasses]);

  useEffect(() => {
    if (!selectedSubjectId || !selectedClassId) return;
    let cancelled = false;

    getSubjectPerformance(selectedClassId, selectedSubjectId)
      .then((data) => !cancelled && setPerformance(data))
      .catch((err) => !cancelled && setPerformanceError(errorMessage(err, "Failed to load performance data.")))
      .finally(() => !cancelled && setLoadingPerformance(false));

    return () => {
      cancelled = true;
    };
  }, [selectedSubjectId, selectedClassId]);

  useEffect(() => {
    if (!selectedSubjectId) return;
    let cancelled = false;

    getSubjectTopics(selectedSubjectId)
      .then((data: Topic[]) => !cancelled && setTopics(data))
      .catch((err: unknown) => !cancelled && setTopicsError(errorMessage(err, "Failed to load topics.")))
      .finally(() => !cancelled && setLoadingTopics(false));

    return () => {
      cancelled = true;
    };
  }, [selectedSubjectId]);

  async function handleCreateTopic(e: React.FormEvent) {
    e.preventDefault();

    if (!newTopicName.trim()) {
      setCreateTopicError("Please enter a topic name.");
      return;
    }

    setCreatingTopic(true);
    setCreateTopicError("");

    try {
      const created = await createTopic(selectedSubjectId, {
        name: newTopicName.trim(),
      });

      setTopics((prev) =>
        [...prev, created].sort((a, b) =>
          a.name.localeCompare(b.name),
        ),
      );

      setNewTopicName("");
      setShowAddTopicForm(false);
      notify("Topic added.");
    } catch (err) {
      setCreateTopicError(
        errorMessage(err, "Failed to create topic. Please try again."),
      );
    } finally {
      setCreatingTopic(false);
    }
  }

  async function handleSaveTopicName(topicId: string) {
    if (!editingTopicName.trim()) {
      setTopicActionError("Topic name cannot be empty.");
      return;
    }

    setSavingTopicId(topicId);
    setTopicActionError("");

    try {
      const updated = await updateTopic(topicId, {
        name: editingTopicName.trim(),
      });

      setTopics((prev) =>
        prev.map((topic) =>
          topic.id === topicId ? updated : topic,
        ),
      );

      setEditingTopicId(null);
      notify("Topic renamed.");
    } catch (err) {
      setTopicActionError(
        errorMessage(err, "Failed to rename this topic. Please try again."),
      );
    } finally {
      setSavingTopicId(null);
    }
  }

  async function handleToggleTopicActive(topic: Topic) {
    setSavingTopicId(topic.id);
    setTopicActionError("");

    try {
      const updated = await updateTopic(topic.id, {
        isActive: !topic.isActive,
      });

      setTopics((prev) =>
        prev.map((item) =>
          item.id === topic.id ? updated : item,
        ),
      );
      notify(updated.isActive ? "Topic turned on." : "Topic turned off.");
    } catch (err) {
      setTopicActionError(
        errorMessage(err, "Failed to update this topic. Please try again."),
      );
    } finally {
      setSavingTopicId(null);
    }
  }

  const selectedSubject =
    subjects.find(
      (subject) => subject.id === selectedSubjectId,
    ) ?? null;

  const selectedClass =
    compatibleClasses.find(
      (schoolClass) => schoolClass.id === selectedClassId,
    ) ?? null;

  return (
    <main className="p-4 sm:p-6 lg:p-8">
      <div>
        <h1 className="text-3xl font-bold">
          Subjects
        </h1>

        <p className="mt-1 text-muted-foreground">
          Inspect student performance by subject and class.
        </p>
      </div>

      {loading ? (
        <p className="mt-6 text-muted-foreground">
          Loading subjects...
        </p>
      ) : loadError ? (
        <p className="mt-6 text-destructive">
          {loadError}
        </p>
      ) : (
        <div className="mt-6 ep-card p-6">
          <div className="flex flex-wrap gap-6">
            <div>
              <label className="mb-1 block text-sm font-medium">
                Subject
              </label>

              <select
                value={selectedSubjectId}
                onChange={(e) => selectSubject(e.target.value)}
                className="w-64 rounded-md border p-2"
              >
                <option value="">
                  Select a subject
                </option>

                {subjects.map((subject) => (
                  <option
                    key={subject.id}
                    value={subject.id}
                  >
                    {subject.name}
                  </option>
                ))}
              </select>
            </div>

            {selectedSubjectId && (
              <div>
                <label className="mb-1 block text-sm font-medium">
                  Class
                </label>

                <select
                  value={selectedClassId}
                  onChange={(e) => selectClass(e.target.value)}
                  disabled={loadingCompatibleClasses}
                  className="w-64 rounded-md border p-2 disabled:opacity-50"
                >
                  <option value="">
                    {loadingCompatibleClasses
                      ? "Loading classes..."
                      : "Select a class"}
                  </option>

                  {compatibleClasses.map((schoolClass) => (
                    <option
                      key={schoolClass.id}
                      value={schoolClass.id}
                    >
                      {schoolClass.level}
                    </option>
                  ))}
                </select>

                {!loadingCompatibleClasses &&
                  compatibleClasses.length === 0 && (
                    <p className="mt-1 text-sm text-muted-foreground">
                      No classes offer this subject yet.
                    </p>
                  )}
              </div>
            )}
          </div>

          {selectedSubject && (
            <div className="mt-6 border-t pt-6">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold">
                  Topics — {selectedSubject.name}
                </h2>

                <button
                  onClick={() => {
                    setShowAddTopicForm(true);
                    setCreateTopicError("");
                  }}
                  className="ep-btn-outline rounded-lg px-3 py-1 font-medium text-sm"
                >
                  Add Topic
                </button>
              </div>

              {showAddTopicForm && (
                <form
                  onSubmit={handleCreateTopic}
                  className="mt-3 flex flex-wrap items-end gap-3"
                >
                  <div>
                    <label className="mb-1 block text-sm font-medium">
                      Topic Name
                    </label>

                    <input
                      type="text"
                      value={newTopicName}
                      onChange={(e) =>
                        setNewTopicName(e.target.value)
                      }
                      placeholder="e.g. Algebra"
                      className="w-64 rounded-md border p-2"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={creatingTopic}
                    className="ep-btn rounded-lg px-5 py-2 font-medium text-sm disabled:opacity-50"
                  >
                    {creatingTopic ? "Adding..." : "Add"}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setShowAddTopicForm(false);
                      setNewTopicName("");
                      setCreateTopicError("");
                    }}
                    className="ep-btn-outline rounded-lg px-4 py-2 font-medium text-sm"
                  >
                    Cancel
                  </button>
                </form>
              )}

              {createTopicError && (
                <p className="mt-2 text-sm text-destructive">
                  {createTopicError}
                </p>
              )}

              {topicActionError && (
                <p className="mt-2 text-sm text-destructive">
                  {topicActionError}
                </p>
              )}

              <div className="mt-4">
                {loadingTopics ? (
                  <p className="text-sm text-muted-foreground">
                    Loading topics...
                  </p>
                ) : topicsError ? (
                  <p className="text-sm text-destructive">
                    {topicsError}
                  </p>
                ) : topics.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No topics have been added for this subject
                    yet.
                  </p>
                ) : (
                  <ul className="divide-y ep-card">
                    {topics.map((topic) => (
                      <li
                        key={topic.id}
                        className="flex items-center justify-between gap-4 px-4 py-3"
                      >
                        {editingTopicId === topic.id ? (
                          <div className="flex flex-1 flex-wrap items-center gap-2">
                            <input
                              type="text"
                              value={editingTopicName}
                              onChange={(e) =>
                                setEditingTopicName(
                                  e.target.value,
                                )
                              }
                              className="w-64 rounded-md border p-2 text-sm"
                            />

                            <button
                              onClick={() =>
                                handleSaveTopicName(topic.id)
                              }
                              disabled={
                                savingTopicId === topic.id
                              }
                              className="ep-btn rounded-lg px-3 py-1 text-sm disabled:opacity-50"
                            >
                              {savingTopicId === topic.id
                                ? "Saving..."
                                : "Save"}
                            </button>

                            <button
                              onClick={() =>
                                setEditingTopicId(null)
                              }
                              className="ep-btn-outline rounded-lg px-3 py-1 font-medium text-sm"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <>
                            <div className="flex items-center gap-3">
                              <span className="text-sm font-medium">
                                {topic.name}
                              </span>

                              <span
                                className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                                  topic.isActive
                                    ? "bg-brand-soft text-brand-strong"
                                    : "bg-muted text-muted-foreground"
                                }`}
                              >
                                {topic.isActive
                                  ? "Active"
                                  : "Inactive"}
                              </span>
                            </div>

                            <div className="flex items-center gap-2">
                              <button
                                onClick={() => {
                                  setEditingTopicId(topic.id);
                                  setEditingTopicName(topic.name);
                                  setTopicActionError("");
                                }}
                                className="ep-btn-outline rounded-lg px-3 py-1 font-medium text-sm"
                              >
                                Edit
                              </button>

                              <button
                                onClick={() =>
                                  handleToggleTopicActive(topic)
                                }
                                disabled={
                                  savingTopicId === topic.id
                                }
                                className="ep-btn-outline rounded-lg px-3 py-1 font-medium text-sm disabled:opacity-50"
                              >
                                {savingTopicId === topic.id
                                  ? "Please wait..."
                                  : topic.isActive
                                    ? "Deactivate"
                                    : "Activate"}
                              </button>
                            </div>
                          </>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {selectedSubject && selectedClass && (
            <div className="mt-6 border-t pt-6">
              <h2 className="text-lg font-semibold">
                {selectedSubject.name} • {selectedClass.level}
              </h2>

              {loadingPerformance ? (
                <p className="mt-4 text-sm text-muted-foreground">
                  Loading performance data...
                </p>
              ) : performanceError ? (
                <p className="mt-4 text-sm text-destructive">
                  {performanceError}
                </p>
              ) : !performance || performance.students.length === 0 ? (
                <p className="mt-4 text-sm text-muted-foreground">
                  No students are enrolled in this class yet.
                </p>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full">
                    <thead className="border-b bg-muted/50">
                      <tr>
                        <th className="px-4 py-2 text-left text-sm font-medium">
                          Student
                        </th>

                        <th className="px-4 py-2 text-left text-sm font-medium">
                          Student ID
                        </th>

                        <th className="px-4 py-2 text-left text-sm font-medium">
                          Average Performance
                        </th>

                        <th className="px-4 py-2 text-left text-sm font-medium">
                          Quizzes Taken
                        </th>
                      </tr>
                    </thead>

                    <tbody>
                      {performance.students.map((student) => (
                        <tr
                          key={student.studentId}
                          className="ep-row border-b last:border-b-0"
                        >
                          <td className="px-4 py-3 text-sm">
                            {student.name}
                          </td>

                          <td className="px-4 py-3 text-sm text-muted-foreground">
                            {student.studentCode}
                          </td>

                          <td className="px-4 py-3 text-sm">
                            {student.averagePercentage}%
                          </td>

                          <td className="px-4 py-3 text-sm">
                            {student.quizzesTaken}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </main>
  );
}
