"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

import {
  getStudentPerformanceIntelligence,
  type StudentPerformanceIntelligence,
  type PerformanceClassification,
  type EvidenceStrength,
  type PerformanceTrend,
  type PerformanceSubjectEntry,
  type PerformanceTopicEntry,
  type PerformanceFocusArea,
} from "@/services/students.service";
import { AnimatedValue } from "@/components/ui/animated-value";
import { PageLoader } from "@/components/ui/page-loader";

const CLASSIFICATION_LABEL: Record<PerformanceClassification, string> = {
  STRONG: "Strong",
  PROFICIENT: "Proficient",
  DEVELOPING: "Developing",
  WEAK: "Weak",
  INSUFFICIENT_DATA: "Not enough evidence",
};

const CLASSIFICATION_TONE: Record<PerformanceClassification, string> = {
  STRONG: "bg-brand-soft text-brand-strong",
  PROFICIENT: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
  DEVELOPING: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  WEAK: "bg-destructive/10 text-destructive",
  INSUFFICIENT_DATA: "bg-muted text-muted-foreground",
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

function TopicRow({ topic }: { topic: PerformanceTopicEntry }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
      <span>{topic.topicName}</span>

      <span className="flex flex-wrap items-center gap-3 text-muted-foreground">
        <span className="font-medium text-foreground">
          {performanceLabel(topic.performance)}
        </span>

        <ClassificationBadge classification={topic.classification} />

        {topic.classification !== "INSUFFICIENT_DATA" && (
          <span className="text-xs">{trendLabel(topic.trend)}</span>
        )}
      </span>
    </li>
  );
}

function SubjectCard({ subject }: { subject: PerformanceSubjectEntry }) {
  return (
    <div className="ep-card p-5">

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-semibold">{subject.subjectName}</h3>

        <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
          <span className="font-medium text-foreground">
            {performanceLabel(subject.performance)}
          </span>

          <ClassificationBadge classification={subject.classification} />

          {subject.classification !== "INSUFFICIENT_DATA" && (
            <>
              <span className="text-xs text-muted-foreground">{evidenceLabel(subject.evidenceStrength)}</span>
              <span className="text-xs">{trendLabel(subject.trend)}</span>
            </>
          )}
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
  );
}

function FocusAreaRow({ area, index }: { area: PerformanceFocusArea; index: number }) {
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
            <span className="text-xs">{trendLabel(area.trend)}</span>
          </div>
        </div>
      </div>
    </li>
  );
}

export default function StudentPerformancePage() {
  const [data, setData] = useState<StudentPerformanceIntelligence | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {

    let cancelled = false;

    async function load() {

      setLoading(true);
      setError("");

      try {

        const result = await getStudentPerformanceIntelligence();

        if (!cancelled) {
          setData(result);
        }

      } catch (err: any) {

        if (!cancelled) {
          setError(
            err.response?.data?.message || "Failed to load your performance data.",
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

  }, []);

  if (loading) {
    return (
      <PageLoader label="Loading your performance data…" />
    );
  }

  if (error) {
    return (
      <p className="text-destructive">
        {error}
      </p>
    );
  }

  if (!data) {
    return null;
  }

  const noEvidence = data.subjects.length === 0;

  return (
    <div>

      <h1 className="text-3xl font-bold">
        Performance
      </h1>

      <p className="mt-1 text-muted-foreground">
        Your quiz and topic performance, based on completed quizzes.
      </p>

      {noEvidence ? (
        <p className="mt-6 ep-card p-6 text-sm text-muted-foreground">
          Complete some quizzes to start building your Performance Intelligence.
        </p>
      ) : (
        <>

          {/* A. Performance Overview */}
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="ep-card p-5">
              <p className="text-sm text-muted-foreground">Strong Topics</p>
              <p className="mt-1 text-2xl font-bold"><AnimatedValue value={data.overview.strongCount} /></p>
            </div>
            <div className="ep-card p-5">
              <p className="text-sm text-muted-foreground">Proficient Topics</p>
              <p className="mt-1 text-2xl font-bold"><AnimatedValue value={data.overview.proficientCount} /></p>
            </div>
            <div className="ep-card p-5">
              <p className="text-sm text-muted-foreground">Developing Topics</p>
              <p className="mt-1 text-2xl font-bold"><AnimatedValue value={data.overview.developingCount} /></p>
            </div>
            <div className="ep-card p-5">
              <p className="text-sm text-muted-foreground">Weak Topics</p>
              <p className="mt-1 text-2xl font-bold"><AnimatedValue value={data.overview.weakCount} /></p>
            </div>
          </div>

          {data.overview.insufficientDataCount > 0 && (
            <p className="mt-2 text-xs text-muted-foreground">
              {data.overview.insufficientDataCount} more topic
              {data.overview.insufficientDataCount === 1 ? "" : "s"} need more practice before they can be assessed.
            </p>
          )}

          {/* B & C. Subject + Topic Performance */}
          <div className="mt-8">
            <h2 className="text-xl font-semibold">Subject Performance</h2>

            <div className="mt-3 space-y-4">
              {data.subjects.map((subject) => (
                <SubjectCard key={subject.subjectId} subject={subject} />
              ))}
            </div>
          </div>

          {/* D. Strong Areas */}
          <div className="mt-8">
            <h2 className="text-xl font-semibold">Your Strong Areas</h2>

            {data.strongAreas.length === 0 ? (
              <p className="mt-3 text-sm text-muted-foreground">
                No topics have reached Strong yet — keep practicing.
              </p>
            ) : (
              <ul className="mt-3 divide-y ep-card">
                {data.strongAreas.map((area) => (
                  <li key={area.topicId} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                    <span>
                      <span className="font-medium">{area.topicName}</span>
                      <span className="ml-2 text-xs text-muted-foreground">{area.subjectName}</span>
                    </span>
                    <span className="flex items-center gap-3">
                      <span className="font-medium">{area.performance}%</span>
                      <span className="text-xs text-muted-foreground">{evidenceLabel(area.evidenceStrength)}</span>
                      <span className="text-xs">{trendLabel(area.trend)}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* E. Focus Areas / Recommended Focus */}
          <div className="mt-8">
            <h2 className="text-xl font-semibold">Recommended Focus</h2>

            <p className="mt-1 text-sm text-muted-foreground">
              Your highest-priority topics, based on real quiz evidence.
            </p>

            {data.focusAreas.length === 0 ? (
              <p className="mt-3 text-sm text-muted-foreground">
                No specific focus areas right now — nice work.
              </p>
            ) : (
              <ol className="mt-3 space-y-3">
                {data.focusAreas.slice(0, 5).map((area, index) => (
                  <FocusAreaRow key={area.topicId} area={area} index={index} />
                ))}
              </ol>
            )}
          </div>

        </>
      )}

      {/* Relationship to Projected Aggregate */}
      <div className="mt-8 ep-card p-5 text-sm text-muted-foreground">
        Your{" "}
        <Link href="/student/bece-pulse" className="font-medium underline">
          Projected Aggregate
        </Link>{" "}
        uses completed Mock performance and supporting Performance Intelligence evidence like this.
      </div>

    </div>
  );
}
