"use client";

import { StatusBadge } from "@/components/ui/status-badge";
import { formatDate } from "@/lib/format";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import {
  getStudentMockDetail,
  type StudentMockDetail,
} from "@/services/bece-pulse-student.service";
import { PageLoader } from "@/components/ui/page-loader";
import { errorMessage, errorStatus } from "@/lib/errors";

export default function StudentMockDetailPage() {
  const params = useParams();
  const mockId = params?.mockId as string;

  const [result, setResult] = useState<StudentMockDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [pending, setPending] = useState(false);

  useEffect(() => {

    if (!mockId) {
      return;
    }

    let cancelled = false;

    async function load() {

      setLoading(true);
      setLoadError("");
      setPending(false);

      try {

        const data = await getStudentMockDetail(mockId);

        if (!cancelled) {
          setResult(data);
        }

      } catch (err) {

        if (cancelled) {
          return;
        }

        if (errorStatus(err) === 409) {
          setPending(true);
        } else if (errorStatus(err) === 404) {
          setLoadError("Mock not found.");
        } else {
          setLoadError(
            errorMessage(err, "Failed to load this Mock's results."),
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

  }, [mockId]);

  if (loading) {
    return (
      <PageLoader label="Loading results…" />
    );
  }

  if (pending) {
    return (
      <div>
        <Link href="/student/bece-pulse" className="ep-back">
          <ArrowLeft className="h-4 w-4" /> Back to BECE Pulse
        </Link>

        <p className="mt-4 rounded-md border bg-card p-4 text-sm text-foreground">
          Results pending. Your Mock results will be available once all
          required subjects have been entered for your class.
        </p>
      </div>
    );
  }

  if (loadError || !result) {
    return (
      <p className="text-destructive">
        {loadError || "This Mock's results could not be found."}
      </p>
    );
  }

  const formattedDate = formatDate(result.mockDate);

  return (
    <div>

      <Link href="/student/bece-pulse" className="ep-back">
          <ArrowLeft className="h-4 w-4" /> Back to BECE Pulse
        </Link>

      <div className="mt-2">
        <h1 className="text-3xl font-bold">
          BECE Pulse
        </h1>

        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h2 className="text-lg font-semibold">
            Mock {result.mockNumber} · {result.mockName}
          </h2>

          {!result.isActive && (
            <StatusBadge label="Inactive" tone="gray" />
          )}

          <StatusBadge label="Complete" tone="green" />
        </div>

        {formattedDate && (
          <p className="mt-1 text-sm text-muted-foreground">
            {formattedDate}
          </p>
        )}

        <p className="mt-1 text-sm text-muted-foreground">
          Class: {result.className}
        </p>
      </div>

      <div className="mt-6 ep-card p-6">
        <p className="text-sm font-medium text-muted-foreground">
          Mock Aggregate
        </p>

        <p className="mt-1 text-4xl font-bold">
          {result.aggregate}
        </p>
      </div>

      <div className="mt-6">
        <h3 className="text-sm font-semibold uppercase text-muted-foreground">
          Core
        </h3>

        <ul className="mt-2 divide-y ep-card">
          {result.core.map((subject) => (
            <li
              key={subject.subjectId}
              className="flex items-center justify-between px-4 py-3 text-sm"
            >
              <span>{subject.subjectName}</span>
              <span className="font-medium">Grade {subject.grade}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-6">
        <h3 className="text-sm font-semibold uppercase text-muted-foreground">
          Elective Subjects
        </h3>

        <ul className="mt-2 divide-y ep-card">
          {result.eligible.map((subject) => (
            <li
              key={subject.subjectId}
              className="flex items-center justify-between px-4 py-3 text-sm"
            >
              <span>{subject.subjectName}</span>

              <span className="flex items-center gap-2">
                <span className="font-medium">Grade {subject.grade}</span>

                {subject.selected && (
                  <span className="rounded-full bg-brand-soft px-2 py-0.5 text-xs font-medium text-brand-strong">
                    Selected
                  </span>
                )}
              </span>
            </li>
          ))}
        </ul>
      </div>

    </div>
  );
}
