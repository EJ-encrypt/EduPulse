"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";

import {
  getStudentMockDetail,
  type StudentMockDetail,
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
          ? "bg-green-100 text-green-700"
          : "bg-gray-100 text-gray-600"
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

      } catch (err: any) {

        if (cancelled) {
          return;
        }

        if (err.response?.status === 409) {
          setPending(true);
        } else if (err.response?.status === 404) {
          setLoadError("Mock not found.");
        } else {
          setLoadError(
            err.response?.data?.message || "Failed to load this Mock's results.",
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
      <p className="text-gray-500">
        Loading results...
      </p>
    );
  }

  if (pending) {
    return (
      <div>
        <Link
          href="/student/bece-pulse"
          className="text-sm text-gray-500 hover:underline"
        >
          ← Back to BECE Pulse
        </Link>

        <p className="mt-4 rounded-md border bg-white p-4 text-sm text-gray-700">
          Results pending. Your Mock results will be available once all
          required subjects have been entered for your class.
        </p>
      </div>
    );
  }

  if (loadError || !result) {
    return (
      <p className="text-red-500">
        {loadError || "This Mock's results could not be found."}
      </p>
    );
  }

  const formattedDate = formatDate(result.mockDate);

  return (
    <div>

      <Link
        href="/student/bece-pulse"
        className="text-sm text-gray-500 hover:underline"
      >
        ← Back to BECE Pulse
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
          <p className="mt-1 text-sm text-gray-500">
            {formattedDate}
          </p>
        )}

        <p className="mt-1 text-sm text-gray-500">
          Class: {result.className}
        </p>
      </div>

      <div className="mt-6 rounded-lg border bg-white p-6">
        <p className="text-sm font-medium text-gray-500">
          Mock Aggregate
        </p>

        <p className="mt-1 text-4xl font-bold">
          {result.aggregate}
        </p>
      </div>

      <div className="mt-6">
        <h3 className="text-sm font-semibold uppercase text-gray-500">
          Core
        </h3>

        <ul className="mt-2 divide-y rounded-lg border bg-white">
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
        <h3 className="text-sm font-semibold uppercase text-gray-500">
          Eligible Subjects
        </h3>

        <ul className="mt-2 divide-y rounded-lg border bg-white">
          {result.eligible.map((subject) => (
            <li
              key={subject.subjectId}
              className="flex items-center justify-between px-4 py-3 text-sm"
            >
              <span>{subject.subjectName}</span>

              <span className="flex items-center gap-2">
                <span className="font-medium">Grade {subject.grade}</span>

                {subject.selected && (
                  <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700">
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
