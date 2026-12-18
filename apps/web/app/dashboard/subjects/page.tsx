"use client";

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
import {
  getBeceSubjectConfig,
  setBeceSubjectConfig,
  type BeceSubjectCategory,
  type BeceSubjectConfigEntry,
} from "@/services/bece-pulse.service";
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

  // BECE Subject Configuration — independent of the Subject/performance
  // workflow above, since this configuration is scoped by Class, not Subject.
  const [selectedBeceClassId, setSelectedBeceClassId] =
    useState("");

  const [beceConfigSubjects, setBeceConfigSubjects] =
    useState<BeceSubjectConfigEntry[]>([]);

  const [beceCategoryDraft, setBeceCategoryDraft] =
    useState<Record<string, BeceSubjectCategory | "">>({});

  const [loadingBeceConfig, setLoadingBeceConfig] =
    useState(false);

  const [beceConfigError, setBeceConfigError] =
    useState("");

  const [savingBeceConfig, setSavingBeceConfig] =
    useState(false);

  const [beceSaveError, setBeceSaveError] =
    useState("");

  const [beceSaveSuccess, setBeceSaveSuccess] =
    useState(false);

  async function loadInitialData() {
    try {
      const [subjectsData, classesData] = await Promise.all([
        getSubjects(),
        getSchoolClasses(),
      ]);

      setSubjects(subjectsData);
      setAllClasses(classesData);
    } catch (err: any) {
      setLoadError(
        err.response?.data?.message ||
          "Failed to load subjects and classes.",
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadInitialData();
  }, []);

  useEffect(() => {
    if (!selectedSubjectId) {
      setCompatibleClasses([]);
      setSelectedClassId("");
      setPerformance(null);
      return;
    }

    let cancelled = false;

    async function loadCompatibleClasses() {
      setLoadingCompatibleClasses(true);
      setSelectedClassId("");
      setPerformance(null);
      setPerformanceError("");

      try {
        const results = await Promise.all(
          allClasses.map(async (schoolClass) => {
            const assignments = await getClassSubjects(
              schoolClass.id,
            );

            const offersSubject = assignments.some(
              (assignment: any) =>
                assignment.subjectId === selectedSubjectId,
            );

            return offersSubject ? schoolClass : null;
          }),
        );

        if (!cancelled) {
          setCompatibleClasses(
            results.filter(
              (schoolClass): schoolClass is SchoolClass =>
                schoolClass !== null,
            ),
          );
        }
      } catch (error) {
        console.error(
          "Failed to load compatible classes:",
          error,
        );
      } finally {
        if (!cancelled) {
          setLoadingCompatibleClasses(false);
        }
      }
    }

    loadCompatibleClasses();

    return () => {
      cancelled = true;
    };
  }, [selectedSubjectId, allClasses]);

  useEffect(() => {
    if (!selectedSubjectId || !selectedClassId) {
      setPerformance(null);
      return;
    }

    let cancelled = false;

    async function loadPerformance() {
      setLoadingPerformance(true);
      setPerformanceError("");

      try {
        const data = await getSubjectPerformance(
          selectedClassId,
          selectedSubjectId,
        );

        if (!cancelled) {
          setPerformance(data);
        }
      } catch (err: any) {
        if (!cancelled) {
          setPerformanceError(
            err.response?.data?.message ||
              "Failed to load performance data.",
          );
        }
      } finally {
        if (!cancelled) {
          setLoadingPerformance(false);
        }
      }
    }

    loadPerformance();

    return () => {
      cancelled = true;
    };
  }, [selectedSubjectId, selectedClassId]);

  useEffect(() => {
    setShowAddTopicForm(false);
    setNewTopicName("");
    setCreateTopicError("");
    setEditingTopicId(null);
    setTopicActionError("");

    if (!selectedSubjectId) {
      setTopics([]);
      return;
    }

    let cancelled = false;

    setLoadingTopics(true);
    setTopicsError("");

    getSubjectTopics(selectedSubjectId)
      .then((data: Topic[]) => {
        if (!cancelled) {
          setTopics(data);
        }
      })
      .catch((err: any) => {
        if (!cancelled) {
          setTopicsError(
            err.response?.data?.message ||
              "Failed to load topics.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingTopics(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [selectedSubjectId]);

  useEffect(() => {
    setBeceSaveError("");
    setBeceSaveSuccess(false);

    if (!selectedBeceClassId) {
      setBeceConfigSubjects([]);
      setBeceCategoryDraft({});
      return;
    }

    let cancelled = false;

    setLoadingBeceConfig(true);
    setBeceConfigError("");

    getBeceSubjectConfig(selectedBeceClassId)
      .then((data: { subjects: BeceSubjectConfigEntry[] }) => {
        if (!cancelled) {
          setBeceConfigSubjects(data.subjects);

          const draft: Record<string, BeceSubjectCategory | ""> = {};

          data.subjects.forEach((entry) => {
            draft[entry.subjectId] = entry.category ?? "";
          });

          setBeceCategoryDraft(draft);
        }
      })
      .catch((err: any) => {
        if (!cancelled) {
          setBeceConfigError(
            err.response?.data?.message ||
              "Failed to load BECE subject configuration.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingBeceConfig(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [selectedBeceClassId]);

  function handleBeceCategoryChange(
    subjectId: string,
    value: BeceSubjectCategory | "",
  ) {
    setBeceCategoryDraft((prev) => ({
      ...prev,
      [subjectId]: value,
    }));

    setBeceSaveSuccess(false);
  }

  async function handleSaveBeceConfig() {
    setSavingBeceConfig(true);
    setBeceSaveError("");
    setBeceSaveSuccess(false);

    const subjects = Object.entries(beceCategoryDraft)
      .filter(([, category]) => category !== "")
      .map(([subjectId, category]) => ({
        subjectId,
        category: category as BeceSubjectCategory,
      }));

    try {
      const updated = await setBeceSubjectConfig(
        selectedBeceClassId,
        subjects,
      );

      setBeceConfigSubjects(updated.subjects);
      setBeceSaveSuccess(true);
    } catch (err: any) {
      setBeceSaveError(
        err.response?.data?.message ||
          "Failed to save BECE subject configuration. Please try again.",
      );
    } finally {
      setSavingBeceConfig(false);
    }
  }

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
    } catch (err: any) {
      setCreateTopicError(
        err.response?.data?.message ||
          "Failed to create topic. Please try again.",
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
    } catch (err: any) {
      setTopicActionError(
        err.response?.data?.message ||
          "Failed to rename this topic. Please try again.",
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
    } catch (err: any) {
      setTopicActionError(
        err.response?.data?.message ||
          "Failed to update this topic. Please try again.",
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
                onChange={(e) =>
                  setSelectedSubjectId(e.target.value)
                }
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
                  onChange={(e) =>
                    setSelectedClassId(e.target.value)
                  }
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

          <div className="mt-6 border-t pt-6">
            <h2 className="text-lg font-semibold">
              BECE Subject Configuration
            </h2>

            <p className="mt-1 text-sm text-muted-foreground">
              Choose which of a class&apos;s offered subjects count toward
              BECE Pulse, and whether each is Core or Eligible.
            </p>

            <div className="mt-4">
              <label className="mb-1 block text-sm font-medium">
                Class
              </label>

              <select
                value={selectedBeceClassId}
                onChange={(e) =>
                  setSelectedBeceClassId(e.target.value)
                }
                className="w-64 rounded-md border p-2"
              >
                <option value="">
                  Select a class
                </option>

                {allClasses.map((schoolClass) => (
                  <option
                    key={schoolClass.id}
                    value={schoolClass.id}
                  >
                    {schoolClass.level}
                  </option>
                ))}
              </select>
            </div>

            {selectedBeceClassId && (
              <div className="mt-4">
                {loadingBeceConfig ? (
                  <p className="text-sm text-muted-foreground">
                    Loading BECE subject configuration...
                  </p>
                ) : beceConfigError ? (
                  <p className="text-sm text-destructive">
                    {beceConfigError}
                  </p>
                ) : beceConfigSubjects.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    This class has no subjects assigned yet. Assign
                    subjects to this class before configuring BECE Pulse.
                  </p>
                ) : (
                  <>
                    <ul className="divide-y ep-card">
                      {beceConfigSubjects.map((entry) => (
                        <li
                          key={entry.subjectId}
                          className="flex items-center justify-between gap-4 px-4 py-3"
                        >
                          <span className="text-sm font-medium">
                            {entry.subjectName}
                          </span>

                          <select
                            value={
                              beceCategoryDraft[entry.subjectId] ?? ""
                            }
                            onChange={(e) =>
                              handleBeceCategoryChange(
                                entry.subjectId,
                                e.target.value as BeceSubjectCategory | "",
                              )
                            }
                            className="w-48 rounded-md border p-2 text-sm"
                          >
                            <option value="">
                              Not in BECE
                            </option>
                            <option value="CORE">
                              Core
                            </option>
                            <option value="ELIGIBLE">
                              Eligible
                            </option>
                          </select>
                        </li>
                      ))}
                    </ul>

                    <div className="mt-4 flex items-center gap-3">
                      <button
                        onClick={handleSaveBeceConfig}
                        disabled={savingBeceConfig}
                        className="ep-btn rounded-lg px-5 py-2 font-medium text-sm disabled:opacity-50"
                      >
                        {savingBeceConfig
                          ? "Saving..."
                          : "Save Configuration"}
                      </button>

                      {beceSaveSuccess && (
                        <span className="text-sm text-brand-strong">
                          Saved.
                        </span>
                      )}

                      {beceSaveError && (
                        <span className="text-sm text-destructive">
                          {beceSaveError}
                        </span>
                      )}
                    </div>
                  </>
                )}
              </div>
            )}
          </div>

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
