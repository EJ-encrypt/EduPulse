"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { rowLink } from "@/lib/row-link";
import { ArrowRight } from "lucide-react";

import {
  getStudentMocks,
  getStudentProjectedAggregate,
  type StudentMockListItem,
  type StudentProjectedAggregate,
  type ProjectedSubject,
  type ProjectionTrend,
} from "@/services/bece-pulse-student.service";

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

function confidenceLabel(confidence: "LOW" | "MODERATE" | "HIGH") {
  return confidence.charAt(0) + confidence.slice(1).toLowerCase();
}

function trendLabel(trend: ProjectionTrend) {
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

function ProjectionSubjectRow({ subject }: { subject: ProjectedSubject }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
      <span>{subject.subjectName}</span>

      <span className="flex items-center gap-3 text-muted-foreground">
        <span className="font-medium text-foreground">
          Grade {subject.projectedGrade}
        </span>

        <span>{trendLabel(subject.trend)}</span>

        {subject.category === "ELIGIBLE" && subject.selectedForAggregate && (
          <span className="rounded-full bg-brand-soft px-2 py-0.5 text-xs font-medium text-brand-strong">
            ✓ Selected
          </span>
        )}
      </span>
    </li>
  );
}

function ProjectedAggregateCard() {
  const [projection, setProjection] = useState<StudentProjectedAggregate | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {

    let cancelled = false;

    async function load() {

      setLoading(true);
      setError(false);

      try {

        const data = await getStudentProjectedAggregate();

        if (!cancelled) {
          setProjection(data);
        }

      } catch {

        if (!cancelled) {
          setError(true);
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

  return (
    <div className="mt-6 ep-card p-6">

      <h2 className="text-lg font-semibold">
        Projected Aggregate
      </h2>

      {loading && (
        <p className="mt-2 text-sm text-muted-foreground">
          Loading your projection...
        </p>
      )}

      {!loading && error && (
        <p className="mt-2 text-sm text-muted-foreground">
          Your projection is temporarily unavailable. Please try again later.
        </p>
      )}

      {!loading && !error && projection?.status === "NOT_AVAILABLE" && (
        <p className="mt-2 text-sm text-muted-foreground">
          {projection.reason}
        </p>
      )}

      {!loading && !error && projection?.status === "AVAILABLE" && (
        <div className="mt-3">

          {projection.projectedAggregate!.lowerBound === projection.projectedAggregate!.upperBound ? (
            <p className="text-4xl font-bold">{projection.projectedAggregate!.lowerBound}</p>
          ) : (
            <>
              <p className="text-4xl font-bold">
                {projection.projectedAggregate!.lowerBound}–{projection.projectedAggregate!.upperBound}
              </p>
              <p className="mt-1 text-sm">
                Most likely: <span className="font-semibold">{projection.projectedAggregate!.mostLikely}</span>
              </p>
            </>
          )}

          <p className="mt-1 text-xs text-muted-foreground">
            EduPulse estimate — not an official BECE result.
          </p>

          <p className="mt-3 text-sm">
            Confidence:{" "}
            <span className="font-medium">
              {confidenceLabel(projection.confidence!)}
            </span>
          </p>

          <p className="mt-1 text-sm text-muted-foreground">
            {projection.explanation}
          </p>

          {projection.basedOnMock && (
            <p className="mt-1 text-xs text-muted-foreground">
              Based on Mock {projection.basedOnMock.mockNumber} · {projection.basedOnMock.name}
            </p>
          )}

          <div className="mt-4">
            <h3 className="text-xs font-semibold uppercase text-muted-foreground">
              Core Subjects
            </h3>

            <ul className="mt-1 divide-y rounded-md border">
              {projection.subjects
                .filter((s) => s.category === "CORE")
                .map((s) => (
                  <ProjectionSubjectRow key={s.subjectId} subject={s} />
                ))}
            </ul>
          </div>

          <div className="mt-4">
            <h3 className="text-xs font-semibold uppercase text-muted-foreground">
              Eligible Subjects
            </h3>

            <ul className="mt-1 divide-y rounded-md border">
              {projection.subjects
                .filter((s) => s.category === "ELIGIBLE")
                .map((s) => (
                  <ProjectionSubjectRow key={s.subjectId} subject={s} />
                ))}
            </ul>
          </div>

        </div>
      )}

    </div>
  );
}

export default function StudentBecePulsePage() {
  const router = useRouter();
  const [mocks, setMocks] = useState<StudentMockListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {

    let cancelled = false;

    async function load() {

      setLoading(true);
      setError("");

      try {

        const data = await getStudentMocks();

        if (!cancelled) {
          setMocks(data.mocks);
        }

      } catch (err: any) {

        if (!cancelled) {
          setError(
            err.response?.data?.message || "Failed to load your Mocks.",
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

  return (
    <div>

      <h1 className="text-3xl font-bold">
        BECE Pulse
      </h1>

      <p className="mt-1 text-muted-foreground">
        Track your Mock examination performance and aggregate.
      </p>

      <ProjectedAggregateCard />

      {loading && (
        <p className="mt-6 text-muted-foreground">
          Loading your Mocks...
        </p>
      )}

      {!loading && error && (
        <p className="mt-6 text-destructive">
          {error}
        </p>
      )}

      {!loading && !error && mocks.length === 0 && (
        <p className="mt-6 text-sm text-muted-foreground">
          No Mocks are available for you yet.
        </p>
      )}

      {!loading && !error && mocks.length > 0 && (
        <div className="mt-6 space-y-4">
          {mocks.map((mock) => {

            const formattedDate = formatDate(mock.date);

            return (
              <div
                key={mock.mockId}
                {...(mock.finalized ? rowLink(() => router.push(`/student/bece-pulse/mocks/${mock.mockId}`)) : {})}
                className={`group flex flex-wrap items-center justify-between gap-4 ep-card p-5 ${mock.finalized ? "ep-card-link ep-row-link" : ""}`}
              >

                <div>
                  <div className="flex flex-wrap items-center gap-3">
                    <h2 className="font-semibold">
                      Mock {mock.mockNumber} · {mock.name}
                    </h2>

                    {!mock.isActive && (
                      <StatusBadge label="Inactive" tone="gray" />
                    )}

                    <StatusBadge
                      label={mock.finalized ? "Complete" : "Results pending"}
                      tone={mock.finalized ? "green" : "gray"}
                    />
                  </div>

                  {formattedDate && (
                    <p className="mt-1 text-sm text-muted-foreground">
                      {formattedDate}
                    </p>
                  )}

                  {mock.finalized && (
                    <p className="mt-1 text-sm">
                      Mock Aggregate:{" "}
                      <span className="font-semibold">
                        {mock.aggregate}
                      </span>
                    </p>
                  )}
                </div>

                {mock.finalized && (
                  <ArrowRight className="h-5 w-5 shrink-0 text-muted-foreground transition-all group-hover:translate-x-1 group-hover:text-primary" />
                )}

              </div>
            );

          })}
        </div>
      )}

    </div>
  );
}
