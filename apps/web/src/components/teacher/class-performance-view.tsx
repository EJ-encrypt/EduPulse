"use client";

import { TOPIC_LEVEL } from "@/lib/topic-level";
import { useEffect, useState } from "react";

import {
  getMyClasses,
  getClassSubjectPerformance,
  getClassPerformanceIntelligence,
  getStudentPerformanceIntelligence,
  type ClassPerformanceIntelligence,
  type ClassPerformanceTopic,
  type ClassFocusArea,
  type StudentAttentionEntry,
  type TeacherStudentPerformanceIntelligence,
} from "@/services/teacher-dashboard.service";

import type {
  PerformanceClassification,
  EvidenceStrength,
  PerformanceTrend,
} from "@/services/students.service";

import { getMyQuizzes } from "@/services/quiz.service";
import { PageLoader } from "@/components/ui/page-loader";
import { errorMessage } from "@/lib/errors";

const CLASSIFICATION_LABEL: Record<PerformanceClassification, string> = {
  STRONG: TOPIC_LEVEL.STRONG.label,
  PROFICIENT: TOPIC_LEVEL.PROFICIENT.label,
  DEVELOPING: TOPIC_LEVEL.DEVELOPING.label,
  WEAK: TOPIC_LEVEL.WEAK.label,
  INSUFFICIENT_DATA: TOPIC_LEVEL.INSUFFICIENT_DATA.label,
};

const CLASSIFICATION_TONE: Record<PerformanceClassification, string> = {
  STRONG: TOPIC_LEVEL.STRONG.badge,
  PROFICIENT: TOPIC_LEVEL.PROFICIENT.badge,
  DEVELOPING: TOPIC_LEVEL.DEVELOPING.badge,
  WEAK: TOPIC_LEVEL.WEAK.badge,
  INSUFFICIENT_DATA: TOPIC_LEVEL.INSUFFICIENT_DATA.badge,
};

function ClassificationBadge({ classification }: { classification: PerformanceClassification }) {
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${CLASSIFICATION_TONE[classification]}`}>
      {CLASSIFICATION_LABEL[classification]}
    </span>
  );
}

function evidenceLabel(evidenceStrength: EvidenceStrength) {
  switch (evidenceStrength) {
    case "HIGH":
      return "High evidence";
    case "MODERATE":
      return "Moderate evidence";
    default:
      return "Limited evidence";
  }
}

function trendLabel(trend: PerformanceTrend) {
  switch (trend) {
    case "IMPROVING":
      return "↗ Improving";
    case "DECLINING":
      return "↘ Declining";
    case "STABLE":
      return "→ Stable";
    default:
      return "Not enough trend data yet";
  }
}

function performanceLabel(performance: number | null) {
  return performance === null ? "—" : `${performance}%`;
}

function ClassTopicRow({ topic }: { topic: ClassPerformanceTopic }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
      <span>{topic.topicName}</span>

      <span className="flex flex-wrap items-center gap-3 text-muted-foreground">
        <span className="font-medium text-foreground">{performanceLabel(topic.performance)}</span>
        <ClassificationBadge classification={topic.classification} />
        {topic.classification !== "INSUFFICIENT_DATA" && (
          <span className="text-xs">{trendLabel(topic.trend)}</span>
        )}
        <span className="text-xs text-muted-foreground">
          {topic.studentsWithEvidence} student{topic.studentsWithEvidence === 1 ? "" : "s"} with evidence
        </span>
      </span>
    </li>
  );
}

function FocusAreaRow({ area, index }: { area: ClassFocusArea; index: number }) {
  return (
    <li className="ep-card p-4">
      <div className="flex items-start gap-3">
        <span className="text-sm font-semibold text-muted-foreground">{index + 1}.</span>

        <div className="flex-1">
          <p className="font-medium">{area.topicName}</p>
          <p className="text-xs text-muted-foreground">{area.subjectName}</p>

          <div className="mt-2 flex flex-wrap items-center gap-3 text-sm">
            <ClassificationBadge classification={area.classification} />
            <span className="font-medium">{area.performance}%</span>
            <span className="text-xs text-muted-foreground">{evidenceLabel(area.evidenceStrength)}</span>
            <span className="text-xs text-muted-foreground">
              {area.studentsWithEvidence} student{area.studentsWithEvidence === 1 ? "" : "s"} with evidence
            </span>
          </div>
        </div>
      </div>
    </li>
  );
}

function StudentDetailPanel({ classId, studentId }: { classId: string; studentId: string }) {
  const [detail, setDetail] = useState<TeacherStudentPerformanceIntelligence | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {

    let cancelled = false;

    async function load() {

      setLoading(true);
      setError("");

      try {

        const data = await getStudentPerformanceIntelligence(classId, studentId);

        if (!cancelled) {
          setDetail(data);
        }

      } catch (err) {

        if (!cancelled) {
          setError(
            errorMessage(err, "Failed to load this student's performance."),
          );
        }

      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }

    }

    load();

    return () => {
      cancelled = true;
    };

  }, [classId, studentId]);

  if (loading) {
    return <p className="px-4 py-3 text-sm text-muted-foreground">Loading student performance...</p>;
  }

  if (error || !detail) {
    return <p className="px-4 py-3 text-sm text-destructive">{error || "Student performance could not be found."}</p>;
  }

  return (
    <div className="space-y-4 bg-muted/50 px-4 py-4">

      <div>
        <h4 className="text-xs font-semibold uppercase text-muted-foreground">Subject Performance</h4>

        <ul className="mt-2 divide-y rounded-md border bg-card">
          {detail.subjects.map((subject) => (
            <li key={subject.subjectId} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
              <span>{subject.subjectName}</span>
              <span className="flex items-center gap-3">
                <span className="font-medium">{performanceLabel(subject.performance)}</span>
                <ClassificationBadge classification={subject.classification} />
                {subject.classification !== "INSUFFICIENT_DATA" && (
                  <span className="text-xs">{trendLabel(subject.trend)}</span>
                )}
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div>
        <h4 className="text-xs font-semibold uppercase text-muted-foreground">Strong Areas</h4>

        {detail.strongAreas.length === 0 ? (
          <p className="mt-1 text-xs text-muted-foreground">No topics have reached Strong yet.</p>
        ) : (
          <ul className="mt-2 divide-y rounded-md border bg-card">
            {detail.strongAreas.map((area) => (
              <li key={area.topicId} className="flex items-center justify-between px-3 py-2 text-sm">
                <span>{area.topicName} <span className="text-xs text-muted-foreground">({area.subjectName})</span></span>
                <span className="font-medium">{area.performance}%</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div>
        <h4 className="text-xs font-semibold uppercase text-muted-foreground">Focus Areas</h4>

        {detail.focusAreas.length === 0 ? (
          <p className="mt-1 text-xs text-muted-foreground">No specific focus areas right now.</p>
        ) : (
          <ul className="mt-2 divide-y rounded-md border bg-card">
            {detail.focusAreas.map((area) => (
              <li key={area.topicId} className="flex items-center justify-between px-3 py-2 text-sm">
                <span>{area.topicName} <span className="text-xs text-muted-foreground">({area.subjectName})</span></span>
                <span className="flex items-center gap-2">
                  <ClassificationBadge classification={area.classification} />
                  <span className="font-medium">{area.performance}%</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

    </div>
  );
}

function ClassIntelligenceSection({ classId }: { classId: string }) {
  const [intelligence, setIntelligence] = useState<ClassPerformanceIntelligence | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [expandedStudentId, setExpandedStudentId] = useState<string | null>(null);

  useEffect(() => {

    let cancelled = false;

    async function load() {

      setLoading(true);
      setError("");
      setExpandedStudentId(null);

      try {

        const data = await getClassPerformanceIntelligence(classId);

        if (!cancelled) {
          setIntelligence(data);
        }

      } catch (err) {

        if (!cancelled) {
          setError(
            errorMessage(err, "Failed to load Performance Intelligence for this class."),
          );
        }

      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }

    }

    load();

    return () => {
      cancelled = true;
    };

  }, [classId]);

  if (loading) {
    return <p className="mt-6 text-muted-foreground">Loading Performance Intelligence...</p>;
  }

  if (error) {
    return <p className="mt-6 text-destructive">{error}</p>;
  }

  if (!intelligence) {
    return null;
  }

  const noEvidence = intelligence.subjects.length === 0;

  return (
    <div className="mt-8">

      <h2 className="text-2xl font-bold">Class Performance Intelligence</h2>

      {noEvidence ? (
        <p className="mt-4 ep-card p-6 text-sm text-muted-foreground">
          No Performance Intelligence data yet. Student quiz activity will appear here once submitted attempts are available.
        </p>
      ) : (
        <>

          {/* Class overview */}
          <div className="mt-4 grid gap-4 sm:grid-cols-3 lg:grid-cols-6">
            <div className="ep-card p-4">
              <p className="text-xs text-muted-foreground">Students</p>
              <p className="mt-1 text-xl font-bold">{intelligence.overview.totalStudents}</p>
            </div>
            <div className="ep-card p-4">
              <p className="text-xs text-muted-foreground">Assessed Topics</p>
              <p className="mt-1 text-xl font-bold">{intelligence.overview.assessedTopicCount}</p>
            </div>
            <div className="ep-card p-4">
              <p className="text-xs text-muted-foreground">Strong</p>
              <p className="mt-1 text-xl font-bold">{intelligence.overview.strongCount}</p>
            </div>
            <div className="ep-card p-4">
              <p className="text-xs text-muted-foreground">Proficient</p>
              <p className="mt-1 text-xl font-bold">{intelligence.overview.proficientCount}</p>
            </div>
            <div className="ep-card p-4">
              <p className="text-xs text-muted-foreground">Developing</p>
              <p className="mt-1 text-xl font-bold">{intelligence.overview.developingCount}</p>
            </div>
            <div className="ep-card p-4">
              <p className="text-xs text-muted-foreground">{TOPIC_LEVEL.WEAK.label}</p>
              <p className="mt-1 text-xl font-bold">{intelligence.overview.weakCount}</p>
            </div>
          </div>

          {/* Focus Areas */}
          <div className="mt-6">
            <h3 className="text-lg font-semibold">Class Focus Areas</h3>

            {intelligence.focusAreas.length === 0 ? (
              <p className="mt-2 text-sm text-muted-foreground">No major focus areas right now.</p>
            ) : (
              <ol className="mt-3 space-y-3">
                {intelligence.focusAreas.slice(0, 5).map((area, index) => (
                  <FocusAreaRow key={`${area.subjectId}-${area.topicId}`} area={area} index={index} />
                ))}
              </ol>
            )}
          </div>

          {/* Subject / Topic performance */}
          <div className="mt-6">
            <h3 className="text-lg font-semibold">Subject Performance</h3>

            <div className="mt-3 space-y-4">
              {intelligence.subjects.map((subject) => (
                <div key={subject.subjectId} className="ep-card p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h4 className="font-semibold">{subject.subjectName}</h4>

                    <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
                      <span className="font-medium text-foreground">{performanceLabel(subject.performance)}</span>
                      <ClassificationBadge classification={subject.classification} />
                      {subject.classification !== "INSUFFICIENT_DATA" && (
                        <span className="text-xs">{trendLabel(subject.trend)}</span>
                      )}
                      <span className="text-xs text-muted-foreground">
                        {subject.studentsWithEvidence} student{subject.studentsWithEvidence === 1 ? "" : "s"}
                      </span>
                    </div>
                  </div>

                  {subject.topics.length > 0 && (
                    <ul className="mt-3 divide-y rounded-md border">
                      {subject.topics.map((topic) => (
                        <ClassTopicRow key={topic.topicId} topic={topic} />
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Students Needing Attention */}
          <div className="mt-6">
            <h3 className="text-lg font-semibold">Students Needing Attention</h3>

            {intelligence.studentsNeedingAttention.length === 0 ? (
              <p className="mt-2 text-sm text-muted-foreground">No students currently meet the attention criteria.</p>
            ) : (
              <div className="mt-3 overflow-hidden ep-card">
                <ul className="divide-y">
                  {intelligence.studentsNeedingAttention.map((student: StudentAttentionEntry) => {

                    const isExpanded = expandedStudentId === student.studentId;

                    return (
                      <li key={student.studentId}>
                        <button
                          type="button"
                          onClick={() => setExpandedStudentId(isExpanded ? null : student.studentId)}
                          aria-expanded={isExpanded}
                          className="flex w-full flex-wrap items-center justify-between gap-3 px-4 py-3 text-left text-sm hover:bg-muted"
                        >
                          <span>
                            <span className="font-medium">{student.studentName}</span>
                            <span className="ml-2 text-xs text-muted-foreground">{student.studentCode ?? "—"}</span>
                          </span>

                          <span className="flex items-center gap-3">
                            <span
                              className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                                student.attentionTier === "HIGH"
                                  ? "bg-destructive/10 text-destructive"
                                  : "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                              }`}
                            >
                              {student.attentionTier === "HIGH" ? "High priority" : "Medium priority"}
                            </span>

                            <span className="text-xs text-muted-foreground">
                              {student.weakTopicCount} need work · {student.developingTopicCount} developing
                            </span>

                            <span className="text-xs text-muted-foreground">{isExpanded ? "Hide" : "View"} detail</span>
                          </span>
                        </button>

                        {isExpanded && (
                          <StudentDetailPanel classId={classId} studentId={student.studentId} />
                        )}
                      </li>
                    );

                  })}
                </ul>
              </div>
            )}
          </div>

          {/* Strong Areas */}
          <div className="mt-6">
            <h3 className="text-lg font-semibold">Class Strong Areas</h3>

            {intelligence.strongAreas.length === 0 ? (
              <p className="mt-2 text-sm text-muted-foreground">No topics have reached Strong yet.</p>
            ) : (
              <ul className="mt-3 divide-y ep-card">
                {intelligence.strongAreas.map((area) => (
                  <li key={`${area.subjectId}-${area.topicId}`} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                    <span>
                      <span className="font-medium">{area.topicName}</span>
                      <span className="ml-2 text-xs text-muted-foreground">{area.subjectName}</span>
                    </span>
                    <span className="flex items-center gap-3">
                      <span className="font-medium">{area.performance}%</span>
                      <span className="text-xs text-muted-foreground">{evidenceLabel(area.evidenceStrength)}</span>
                      <span className="text-xs text-muted-foreground">
                        {area.studentsWithEvidence} student{area.studentsWithEvidence === 1 ? "" : "s"}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

        </>
      )}

    </div>
  );
}

interface ClassGroup {
  id: string;
  level: string;
  subjects: { id: string; name: string }[];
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
  studentCode: string | null;
  name: string;
  averagePercentage: number;
  quizzesTaken: number;
  quizHistory: QuizHistoryEntry[];
}

interface ClassSubjectPerformance {
  classId: string;
  className: string;
  subjectId: string;
  subjectName: string;
  students: StudentPerformance[];
}

interface TeacherQuiz {
  id: string;
  title: string;
  isPublished: boolean;
  createdAt: string;
  classId: string;
  subjectId: string;
}

/** Quiz results and topic strengths for one class and subject (Classes → Quiz results & topics). */
export function ClassPerformanceView() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [classes, setClasses] = useState<ClassGroup[]>([]);
  const [allQuizzes, setAllQuizzes] = useState<TeacherQuiz[]>([]);

  const [selectedClassId, setSelectedClassId] =
    useState<string | null>(null);

  const [selectedSubjectId, setSelectedSubjectId] =
    useState<string | null>(null);

  const [selectedQuizId, setSelectedQuizId] =
    useState<string | null>(null);

  const [perfResult, setPerfResult] = useState<{
    key: string;
    data: ClassSubjectPerformance | null;
    error: string;
  } | null>(null);

  const perfKey =
    selectedClassId && selectedSubjectId ? `${selectedClassId}:${selectedSubjectId}` : null;
  const perfCurrent = perfKey && perfResult?.key === perfKey ? perfResult : null;
  const performance = perfCurrent?.data ?? null;
  const performanceError = perfCurrent?.error ?? "";
  const loadingPerformance = perfKey !== null && perfCurrent === null;

  // Initial load: classes/subjects the teacher is authorized to teach,
  // and their own quizzes (used only to populate the quiz dropdown —
  // filtered client-side below, never fetched per-selection).
  useEffect(() => {

    async function load() {

      try {

        const [classesData, quizzesData] =
          await Promise.all([
            getMyClasses(),
            getMyQuizzes(),
          ]);

        setClasses(classesData.classes);
        setAllQuizzes(quizzesData);

        // Open on the first class and subject, like the Overview tab.
        const firstClass = classesData.classes[0];
        if (firstClass) {
          setSelectedClassId(firstClass.id);
          setSelectedSubjectId(firstClass.subjects[0]?.id ?? null);
        }

      } catch (err) {

        setError(
          errorMessage(err, "Failed to load your classes and quizzes."),
        );

      } finally {
        setLoading(false);
      }

    }

    load();

  }, []);

  // Fetch class+subject performance (the shared data source for the
  // results table) only when the class or subject changes — never
  // re-fetched when just the quiz selection changes.
  useEffect(() => {
    if (!selectedClassId || !selectedSubjectId) return;
    const key = `${selectedClassId}:${selectedSubjectId}`;
    let cancelled = false;

    getClassSubjectPerformance(selectedClassId, selectedSubjectId)
      .then((data) => {
        if (!cancelled) setPerfResult({ key, data, error: "" });
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setPerfResult({ key, data: null, error: errorMessage(err, "Failed to load results for this class and subject.") });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [selectedClassId, selectedSubjectId]);

  function handleSelectClass(classId: string) {
    setSelectedClassId(classId || null);

    const nextClass = classes.find(
      (schoolClass) => schoolClass.id === classId,
    );

    setSelectedSubjectId(
      nextClass && nextClass.subjects.length > 0
        ? nextClass.subjects[0].id
        : null,
    );

    setSelectedQuizId(null);
  }

  function handleSelectSubject(subjectId: string) {
    setSelectedSubjectId(subjectId || null);
    setSelectedQuizId(null);
  }

  if (loading) {
    return (
      <PageLoader label="Loading your classes…" />
    );
  }

  if (error) {
    return (
      <p className="text-destructive">
        {error}
      </p>
    );
  }

  const selectedClass =
    classes.find(
      (schoolClass) => schoolClass.id === selectedClassId,
    ) ?? null;

  const selectedSubject =
    selectedClass?.subjects.find(
      (subject) => subject.id === selectedSubjectId,
    ) ?? null;

  // Published quizzes for the selected class + subject, numbered in
  // creation order for display only. This numbering is not stored
  // anywhere — it's derived fresh every render.
  const publishedQuizzes = selectedClass && selectedSubject
    ? [...allQuizzes]
        .filter(
          (quiz) =>
            quiz.classId === selectedClass.id &&
            quiz.subjectId === selectedSubject.id &&
            quiz.isPublished,
        )
        .sort(
          (a, b) =>
            new Date(a.createdAt).getTime() -
            new Date(b.createdAt).getTime(),
        )
    : [];

  const numberedQuizzes = publishedQuizzes.map((quiz, index) => ({
    ...quiz,
    displayLabel: `Quiz ${index + 1} - ${quiz.title}`,
  }));

  // If the previously selected quiz no longer appears in the filtered
  // list (e.g. after changing class/subject), treat it as unselected
  // rather than silently pointing at stale data.
  const selectedQuiz =
    numberedQuizzes.find((quiz) => quiz.id === selectedQuizId) ?? null;

  const students = performance?.students ?? [];

  return (
    <div>

      <p className="text-muted-foreground">
        Topic strengths for the class, and how each student did on a quiz you choose.
      </p>

      {classes.length === 0 ? (
        <p className="mt-6 text-sm text-muted-foreground">
          You have no assigned classes yet. Contact your
          school administrator.
        </p>
      ) : (
        <>
          {/* Class / Subject / Quiz selection */}
          <div className="mt-6 flex flex-wrap gap-4">
            <div>
              <label className="mb-1 block text-sm font-medium">
                Class
              </label>

              <select
                value={selectedClassId ?? ""}
                onChange={(e) => handleSelectClass(e.target.value)}
                className="rounded-md border p-2"
              >
                <option value="">Select a class</option>

                {classes.map((schoolClass) => (
                  <option key={schoolClass.id} value={schoolClass.id}>
                    {schoolClass.level}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
                Subject
              </label>

              <select
                value={selectedSubjectId ?? ""}
                onChange={(e) => handleSelectSubject(e.target.value)}
                disabled={!selectedClass}
                className="rounded-md border p-2 disabled:bg-muted disabled:opacity-70"
              >
                <option value="">Select a subject</option>

                {selectedClass?.subjects.map((subject) => (
                  <option key={subject.id} value={subject.id}>
                    {subject.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
                Quiz
              </label>

              <select
                value={selectedQuizId ?? ""}
                onChange={(e) => setSelectedQuizId(e.target.value || null)}
                disabled={!selectedClass || !selectedSubject}
                className="min-w-[16rem] rounded-md border p-2 disabled:bg-muted disabled:opacity-70"
              >
                <option value="">Select a quiz</option>

                {numberedQuizzes.map((quiz) => (
                  <option key={quiz.id} value={quiz.id}>
                    {quiz.displayLabel}
                  </option>
                ))}
              </select>

              {selectedClass && selectedSubject &&
                numberedQuizzes.length === 0 && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    No published quizzes yet for this class and subject.
                  </p>
                )}
            </div>
          </div>

          {selectedClass && (
            <ClassIntelligenceSection classId={selectedClass.id} />
          )}

          {/* Results */}
          {selectedClass && selectedSubject && selectedQuiz && (
            <div className="mt-8">
              <h2 className="text-xl font-semibold">
                {selectedQuiz.displayLabel}
              </h2>

              <p className="mt-1 text-sm text-muted-foreground">
                {selectedClass.level} • {selectedSubject.name}
              </p>

              {loadingPerformance ? (
                <p className="mt-4 text-sm text-muted-foreground">
                  Loading results...
                </p>
              ) : performanceError ? (
                <p className="mt-4 text-sm text-destructive">
                  {performanceError}
                </p>
              ) : students.length === 0 ? (
                <p className="mt-4 text-sm text-muted-foreground">
                  No students are enrolled in this class yet.
                </p>
              ) : (
                <div className="mt-4 overflow-hidden ep-card">
                  <table className="w-full">
                    <thead className="border-b bg-muted/50">
                      <tr>
                        <th className="px-6 py-3 text-left">
                          Student Name
                        </th>
                        <th className="px-6 py-3 text-left">
                          Student ID
                        </th>
                        <th className="px-6 py-3 text-left">
                          Quiz
                        </th>
                        <th className="px-6 py-3 text-left">
                          Raw Score
                        </th>
                        <th className="px-6 py-3 text-left">
                          Score (%)
                        </th>
                      </tr>
                    </thead>

                    <tbody>
                      {students.map((student) => {

                        const attempt = student.quizHistory.find(
                          (entry) => entry.quizId === selectedQuiz.id,
                        );

                        return (
                          <tr
                            key={student.studentId}
                            className="ep-row border-b last:border-b-0"
                          >
                            <td className="px-6 py-4">
                              {student.name}
                            </td>
                            <td className="px-6 py-4">
                              {student.studentCode ?? "—"}
                            </td>
                            <td className="px-6 py-4">
                              {selectedQuiz.displayLabel}
                            </td>
                            <td className="px-6 py-4">
                              {attempt ? attempt.score : "Not attempted"}
                            </td>
                            <td className="px-6 py-4">
                              {attempt ? `${attempt.percentage}%` : "—"}
                            </td>
                          </tr>
                        );

                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </>
      )}

    </div>
  );
}
