"use client";

import { Fragment, useEffect, useState } from "react";

import {
  getSchoolPerformanceIntelligence,
  getClassPerformanceIntelligence,
  getStudentPerformanceIntelligence,
  type AdminSchoolPerformanceIntelligence,
  type AdminClassPerformanceIntelligence,
  type AdminStudentPerformanceIntelligence,
  type AdminPerformanceTopic,
  type AdminFocusArea,
} from "@/services/admin-performance-intelligence.service";

import type {
  PerformanceClassification,
  EvidenceStrength,
  PerformanceTrend,
} from "@/services/students.service";

const CLASSIFICATION_LABEL: Record<PerformanceClassification, string> = {
  STRONG: "Strong",
  PROFICIENT: "Proficient",
  DEVELOPING: "Developing",
  WEAK: "Weak",
  INSUFFICIENT_DATA: "Not enough evidence",
};

const CLASSIFICATION_TONE: Record<PerformanceClassification, string> = {
  STRONG: "bg-green-100 text-green-700",
  PROFICIENT: "bg-blue-100 text-blue-700",
  DEVELOPING: "bg-amber-100 text-amber-700",
  WEAK: "bg-red-100 text-red-700",
  INSUFFICIENT_DATA: "bg-gray-100 text-gray-600",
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
  return performance === null ? "Not enough evidence" : `${performance}%`;
}

function TopicRow({ topic }: { topic: AdminPerformanceTopic }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
      <span>{topic.topicName}</span>
      <span className="flex flex-wrap items-center gap-3 text-gray-600">
        <span className="font-medium text-gray-900">{performanceLabel(topic.performance)}</span>
        <ClassificationBadge classification={topic.classification} />
        {topic.classification !== "INSUFFICIENT_DATA" && (
          <span className="text-xs">{trendLabel(topic.trend)}</span>
        )}
        <span className="text-xs text-gray-500">
          {topic.studentsWithEvidence} student{topic.studentsWithEvidence === 1 ? "" : "s"}
        </span>
      </span>
    </li>
  );
}

function FocusAreaRow({ area, index }: { area: AdminFocusArea; index: number }) {
  return (
    <li className="rounded-lg border bg-white p-4">
      <div className="flex items-start gap-3">
        <span className="text-sm font-semibold text-gray-400">{index + 1}.</span>
        <div className="flex-1">
          <p className="font-medium">{area.topicName}</p>
          <p className="text-xs text-gray-500">{area.subjectName}</p>
          <div className="mt-2 flex flex-wrap items-center gap-3 text-sm">
            <ClassificationBadge classification={area.classification} />
            <span className="font-medium">{area.performance}%</span>
            <span className="text-xs text-gray-500">{evidenceLabel(area.evidenceStrength)}</span>
            <span className="text-xs text-gray-500">
              {area.studentsWithEvidence} student{area.studentsWithEvidence === 1 ? "" : "s"}
            </span>
          </div>
        </div>
      </div>
    </li>
  );
}

function StudentDetailPanel({ studentId }: { studentId: string }) {
  const [detail, setDetail] = useState<AdminStudentPerformanceIntelligence | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {

    let cancelled = false;

    async function load() {

      setLoading(true);
      setError("");

      try {

        const data = await getStudentPerformanceIntelligence(studentId);

        if (!cancelled) {
          setDetail(data);
        }

      } catch (err: any) {

        if (!cancelled) {
          setError(err.response?.data?.message || "Failed to load this student's performance.");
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

  }, [studentId]);

  if (loading) {
    return <p className="px-4 py-3 text-sm text-gray-500">Loading student performance...</p>;
  }

  if (error || !detail) {
    return <p className="px-4 py-3 text-sm text-red-500">{error || "Student performance could not be found."}</p>;
  }

  return (
    <div className="space-y-4 bg-gray-50 px-4 py-4">

      <p className="text-xs text-gray-500">Class: {detail.className}</p>

      <div>
        <h4 className="text-xs font-semibold uppercase text-gray-500">Subject Performance</h4>
        <ul className="mt-2 divide-y rounded-md border bg-white">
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
        <h4 className="text-xs font-semibold uppercase text-gray-500">Strong Areas</h4>
        {detail.strongAreas.length === 0 ? (
          <p className="mt-1 text-xs text-gray-500">No topics have reached Strong yet.</p>
        ) : (
          <ul className="mt-2 divide-y rounded-md border bg-white">
            {detail.strongAreas.map((area) => (
              <li key={area.topicId} className="flex items-center justify-between px-3 py-2 text-sm">
                <span>{area.topicName} <span className="text-xs text-gray-500">({area.subjectName})</span></span>
                <span className="font-medium">{area.performance}%</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div>
        <h4 className="text-xs font-semibold uppercase text-gray-500">Focus Areas</h4>
        {detail.focusAreas.length === 0 ? (
          <p className="mt-1 text-xs text-gray-500">No specific focus areas right now.</p>
        ) : (
          <ul className="mt-2 divide-y rounded-md border bg-white">
            {detail.focusAreas.map((area) => (
              <li key={area.topicId} className="flex items-center justify-between px-3 py-2 text-sm">
                <span>{area.topicName} <span className="text-xs text-gray-500">({area.subjectName})</span></span>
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

function ClassDetailPanel({ classId }: { classId: string }) {
  const [detail, setDetail] = useState<AdminClassPerformanceIntelligence | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {

    let cancelled = false;

    async function load() {

      setLoading(true);
      setError("");

      try {

        const data = await getClassPerformanceIntelligence(classId);

        if (!cancelled) {
          setDetail(data);
        }

      } catch (err: any) {

        if (!cancelled) {
          setError(err.response?.data?.message || "Failed to load this class's Performance Intelligence.");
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
    return <p className="px-4 py-3 text-sm text-gray-500">Loading class Performance Intelligence...</p>;
  }

  if (error || !detail) {
    return <p className="px-4 py-3 text-sm text-red-500">{error || "This class's Performance Intelligence could not be found."}</p>;
  }

  return (
    <div className="space-y-4 bg-gray-50 px-4 py-4">

      <div>
        <h4 className="text-xs font-semibold uppercase text-gray-500">Subject Performance</h4>

        {detail.subjects.length === 0 ? (
          <p className="mt-1 text-xs text-gray-500">No Performance Intelligence data yet for this class.</p>
        ) : (
          <div className="mt-2 space-y-3">
            {detail.subjects.map((subject) => (
              <div key={subject.subjectId} className="rounded-md border bg-white p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium text-sm">{subject.subjectName}</span>
                  <span className="flex flex-wrap items-center gap-3 text-sm text-gray-600">
                    <span className="font-medium text-gray-900">{performanceLabel(subject.performance)}</span>
                    <ClassificationBadge classification={subject.classification} />
                    <span className="text-xs text-gray-500">{subject.studentsWithEvidence} students</span>
                  </span>
                </div>
                {subject.topics.length > 0 && (
                  <ul className="mt-2 divide-y rounded-md border">
                    {subject.topics.map((topic) => (
                      <TopicRow key={topic.topicId} topic={topic} />
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <div>
        <h4 className="text-xs font-semibold uppercase text-gray-500">Focus Areas</h4>
        {detail.focusAreas.length === 0 ? (
          <p className="mt-1 text-xs text-gray-500">No major focus areas right now.</p>
        ) : (
          <ol className="mt-2 space-y-2">
            {detail.focusAreas.slice(0, 5).map((area, index) => (
              <FocusAreaRow key={area.topicId} area={area} index={index} />
            ))}
          </ol>
        )}
      </div>

      <div>
        <h4 className="text-xs font-semibold uppercase text-gray-500">Students Needing Attention</h4>
        {detail.studentsNeedingAttention.length === 0 ? (
          <p className="mt-1 text-xs text-gray-500">No students currently meet the attention criteria.</p>
        ) : (
          <ul className="mt-2 divide-y rounded-md border bg-white">
            {detail.studentsNeedingAttention.map((student) => (
              <li key={student.studentId} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
                <span>{student.studentName} <span className="text-xs text-gray-500">{student.studentCode ?? "—"}</span></span>
                <span className="text-xs text-gray-500">
                  {student.weakTopicCount} weak · {student.developingTopicCount} developing
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

    </div>
  );
}

export default function AdminPerformancePage() {
  const [data, setData] = useState<AdminSchoolPerformanceIntelligence | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [expandedClassId, setExpandedClassId] = useState<string | null>(null);
  const [expandedStudentId, setExpandedStudentId] = useState<string | null>(null);

  useEffect(() => {

    let cancelled = false;

    async function load() {

      setLoading(true);
      setError("");

      try {

        const result = await getSchoolPerformanceIntelligence();

        if (!cancelled) {
          setData(result);
        }

      } catch (err: any) {

        if (!cancelled) {
          setError(err.response?.data?.message || "Failed to load school Performance Intelligence.");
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

  }, []);

  if (loading) {
    return <p className="text-gray-500">Loading Performance Intelligence...</p>;
  }

  if (error) {
    return <p className="text-red-500">{error}</p>;
  }

  if (!data) {
    return null;
  }

  const noEvidence = data.subjects.length === 0;

  return (
    <div>

      <h1 className="text-3xl font-bold">Performance Intelligence</h1>
      <p className="mt-1 text-gray-500">{data.school.schoolName} — school-wide academic evidence.</p>

      {noEvidence ? (
        <p className="mt-6 rounded-lg border bg-white p-6 text-sm text-gray-500">
          No Performance Intelligence data yet. Student quiz activity will appear here once submitted attempts are available.
        </p>
      ) : (
        <>

          {/* School Overview */}
          <div className="mt-6 grid gap-4 sm:grid-cols-3 lg:grid-cols-7">
            <div className="rounded-lg border bg-white p-4">
              <p className="text-xs text-gray-500">Students</p>
              <p className="mt-1 text-xl font-bold">{data.overview.totalStudents}</p>
            </div>
            <div className="rounded-lg border bg-white p-4">
              <p className="text-xs text-gray-500">Classes</p>
              <p className="mt-1 text-xl font-bold">{data.overview.totalClasses}</p>
            </div>
            <div className="rounded-lg border bg-white p-4">
              <p className="text-xs text-gray-500">Assessed Topics</p>
              <p className="mt-1 text-xl font-bold">{data.overview.assessedTopicCount}</p>
            </div>
            <div className="rounded-lg border bg-white p-4">
              <p className="text-xs text-gray-500">Strong</p>
              <p className="mt-1 text-xl font-bold">{data.overview.strongCount}</p>
            </div>
            <div className="rounded-lg border bg-white p-4">
              <p className="text-xs text-gray-500">Proficient</p>
              <p className="mt-1 text-xl font-bold">{data.overview.proficientCount}</p>
            </div>
            <div className="rounded-lg border bg-white p-4">
              <p className="text-xs text-gray-500">Developing</p>
              <p className="mt-1 text-xl font-bold">{data.overview.developingCount}</p>
            </div>
            <div className="rounded-lg border bg-white p-4">
              <p className="text-xs text-gray-500">Weak</p>
              <p className="mt-1 text-xl font-bold">{data.overview.weakCount}</p>
            </div>
          </div>

          {/* Class Comparison */}
          <div className="mt-8">
            <h2 className="text-xl font-semibold">Class Comparison</h2>

            {data.classes.length === 0 ? (
              <p className="mt-2 text-sm text-gray-500">No classes have been set up yet.</p>
            ) : (
              <div className="mt-3 overflow-x-auto rounded-lg border bg-white">
                <table className="w-full">
                  <thead className="border-b bg-gray-50">
                    <tr>
                      <th className="px-4 py-2 text-left text-sm font-medium">Class</th>
                      <th className="px-4 py-2 text-left text-sm font-medium">Students</th>
                      <th className="px-4 py-2 text-left text-sm font-medium">Assessed</th>
                      <th className="px-4 py-2 text-left text-sm font-medium">Weak</th>
                      <th className="px-4 py-2 text-left text-sm font-medium">Developing</th>
                      <th className="px-4 py-2 text-left text-sm font-medium">Proficient</th>
                      <th className="px-4 py-2 text-left text-sm font-medium">Strong</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.classes.map((schoolClass) => {

                      const isExpanded = expandedClassId === schoolClass.classId;

                      return (
                        <Fragment key={schoolClass.classId}>
                          <tr className="border-b last:border-b-0">
                            <td className="px-4 py-3 text-sm">
                              <button
                                type="button"
                                onClick={() => setExpandedClassId(isExpanded ? null : schoolClass.classId)}
                                aria-expanded={isExpanded}
                                className="font-medium text-left hover:underline"
                              >
                                {schoolClass.className}
                              </button>
                            </td>
                            <td className="px-4 py-3 text-sm">{schoolClass.totalStudents}</td>
                            <td className="px-4 py-3 text-sm">{schoolClass.assessedTopicCount}</td>
                            <td className="px-4 py-3 text-sm">{schoolClass.weakCount}</td>
                            <td className="px-4 py-3 text-sm">{schoolClass.developingCount}</td>
                            <td className="px-4 py-3 text-sm">{schoolClass.proficientCount}</td>
                            <td className="px-4 py-3 text-sm">{schoolClass.strongCount}</td>
                          </tr>
                          {isExpanded && (
                            <tr className="border-b last:border-b-0">
                              <td colSpan={7} className="p-0">
                                <ClassDetailPanel classId={schoolClass.classId} />
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      );

                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* School Focus Areas */}
          <div className="mt-8">
            <h2 className="text-xl font-semibold">School Focus Areas</h2>

            {data.focusAreas.length === 0 ? (
              <p className="mt-2 text-sm text-gray-500">No major school-wide focus areas right now.</p>
            ) : (
              <ol className="mt-3 space-y-3">
                {data.focusAreas.slice(0, 5).map((area, index) => (
                  <FocusAreaRow key={`${area.subjectId}-${area.topicId}`} area={area} index={index} />
                ))}
              </ol>
            )}
          </div>

          {/* Subject Performance */}
          <div className="mt-8">
            <h2 className="text-xl font-semibold">Subject Performance</h2>

            <div className="mt-3 space-y-4">
              {data.subjects.map((subject) => (
                <div key={subject.subjectId} className="rounded-lg border bg-white p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="font-semibold">{subject.subjectName}</h3>
                    <div className="flex flex-wrap items-center gap-3 text-sm text-gray-600">
                      <span className="font-medium text-gray-900">{performanceLabel(subject.performance)}</span>
                      <ClassificationBadge classification={subject.classification} />
                      {subject.classification !== "INSUFFICIENT_DATA" && (
                        <span className="text-xs">{trendLabel(subject.trend)}</span>
                      )}
                      <span className="text-xs text-gray-500">{subject.studentsWithEvidence} students</span>
                    </div>
                  </div>
                  {subject.topics.length > 0 && (
                    <ul className="mt-3 divide-y rounded-md border">
                      {subject.topics.map((topic) => (
                        <TopicRow key={topic.topicId} topic={topic} />
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Strong Areas */}
          <div className="mt-8">
            <h2 className="text-xl font-semibold">School Strong Areas</h2>

            {data.strongAreas.length === 0 ? (
              <p className="mt-2 text-sm text-gray-500">No topics have reached Strong yet.</p>
            ) : (
              <ul className="mt-3 divide-y rounded-lg border bg-white">
                {data.strongAreas.map((area) => (
                  <li key={`${area.subjectId}-${area.topicId}`} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                    <span>
                      <span className="font-medium">{area.topicName}</span>
                      <span className="ml-2 text-xs text-gray-500">{area.subjectName}</span>
                    </span>
                    <span className="flex items-center gap-3">
                      <span className="font-medium">{area.performance}%</span>
                      <span className="text-xs text-gray-500">{evidenceLabel(area.evidenceStrength)}</span>
                      <span className="text-xs text-gray-500">{area.studentsWithEvidence} students</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Students Needing Attention */}
          <div className="mt-8">
            <h2 className="text-xl font-semibold">Students Needing Attention</h2>

            {data.studentsNeedingAttention.length === 0 ? (
              <p className="mt-2 text-sm text-gray-500">No students currently meet the attention criteria.</p>
            ) : (
              <div className="mt-3 overflow-hidden rounded-lg border bg-white">
                <ul className="divide-y">
                  {data.studentsNeedingAttention.map((student) => {

                    const isExpanded = expandedStudentId === student.studentId;

                    return (
                      <li key={student.studentId}>
                        <button
                          type="button"
                          onClick={() => setExpandedStudentId(isExpanded ? null : student.studentId)}
                          aria-expanded={isExpanded}
                          className="flex w-full flex-wrap items-center justify-between gap-3 px-4 py-3 text-left text-sm hover:bg-gray-50"
                        >
                          <span>
                            <span className="font-medium">{student.studentName}</span>
                            <span className="ml-2 text-xs text-gray-500">{student.studentCode ?? "—"}</span>
                            <span className="ml-2 text-xs text-gray-500">{student.className ?? "—"}</span>
                          </span>
                          <span className="flex items-center gap-3">
                            <span
                              className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                                student.attentionTier === "HIGH"
                                  ? "bg-red-100 text-red-700"
                                  : "bg-amber-100 text-amber-700"
                              }`}
                            >
                              {student.attentionTier === "HIGH" ? "High priority" : "Medium priority"}
                            </span>
                            <span className="text-xs text-gray-500">
                              {student.weakTopicCount} weak · {student.developingTopicCount} developing
                            </span>
                            <span className="text-xs text-gray-400">{isExpanded ? "Hide" : "View"} detail</span>
                          </span>
                        </button>
                        {isExpanded && <StudentDetailPanel studentId={student.studentId} />}
                      </li>
                    );

                  })}
                </ul>
              </div>
            )}
          </div>

        </>
      )}

    </div>
  );
}
