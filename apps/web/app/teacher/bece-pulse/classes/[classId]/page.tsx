"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";

import {
  getTeacherClassMocks,
  type TeacherClassMock,
} from "@/services/bece-pulse-teacher.service";
import { PageLoader } from "@/components/ui/page-loader";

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

export default function TeacherClassMocksPage() {
  const params = useParams();
  const classId = params?.classId as string;

  const [className, setClassName] = useState("");
  const [mocks, setMocks] = useState<TeacherClassMock[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {

    if (!classId) {
      return;
    }

    let cancelled = false;

    async function load() {

      setLoading(true);
      setError("");

      try {

        const data = await getTeacherClassMocks(classId);

        if (!cancelled) {
          setClassName(data.className);
          setMocks(data.mocks);
        }

      } catch (err: any) {

        if (!cancelled) {
          setError(
            err.response?.data?.message ||
              "Failed to load Mocks for this class.",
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
    return (
      <PageLoader label="Loading Mocks…" />
    );
  }

  if (error) {
    return (
      <p className="text-destructive">
        {error}
      </p>
    );
  }

  return (
    <div>

      <Link href="/teacher/bece-pulse" className="ep-back">
        <ArrowLeft className="h-4 w-4" /> BECE Pulse
      </Link>

      <h1 className="mt-4 text-3xl font-bold">
        BECE Pulse · {className}
      </h1>

      <p className="mt-1 text-muted-foreground">
        Tap a subject to enter its scores, or open the class results.
      </p>

      {mocks.length === 0 ? (
        <p className="mt-6 text-sm text-muted-foreground">
          No Mocks have been set up for this class yet.
        </p>
      ) : (
        <div className="mt-6 space-y-4">
          {mocks.map((mock) => {

            const formattedDate = formatDate(mock.date);

            return (
              <div
                key={mock.mockId}
                className="ep-card p-6"
              >

                <div className="flex flex-wrap items-center gap-3">
                  <h2 className="text-lg font-semibold">
                    Mock {mock.mockNumber} · {mock.name}
                  </h2>

                  <StatusBadge
                    label={mock.isActive ? "Active" : "Inactive"}
                    tone={mock.isActive ? "green" : "gray"}
                  />

                  <StatusBadge
                    label={mock.finalized ? "Complete" : "Pending"}
                    tone={mock.finalized ? "green" : "gray"}
                  />
                </div>

                {formattedDate && (
                  <p className="mt-1 text-sm text-muted-foreground">
                    {formattedDate}
                  </p>
                )}

                <div className="mt-4">
                  <h3 className="text-sm font-semibold">
                    Enter scores
                  </h3>

                  {mock.mySubjects.length === 0 ? (
                    <p className="mt-1 text-sm text-muted-foreground">
                      You are not assigned to any BECE subject for this Mock.
                    </p>
                  ) : (
                    <ul className="mt-2 flex flex-wrap gap-2">
                      {mock.mySubjects.map((subject) => (
                        <li key={subject.subjectId}>
                          <Link
                            href={`/teacher/bece-pulse/classes/${classId}/mocks/${mock.mockId}/subjects/${subject.subjectId}`}
                            className="ep-btn-outline inline-flex rounded-full px-4 py-1.5 text-sm font-medium"
                          >
                            {subject.subjectName}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="mt-4 border-t pt-4">
                  {mock.finalized ? (
                    <Link
                      href={`/teacher/bece-pulse/classes/${classId}/mocks/${mock.mockId}/results`}
                      className="group -mx-3 flex items-center justify-between rounded-lg px-3 py-2.5 transition-colors hover:bg-brand-soft/60"
                    >
                      <span>
                        <span className="block text-sm font-semibold">Class results</span>
                        <span className="block text-sm text-muted-foreground">Aggregates and positions for every student</span>
                      </span>
                      <ArrowRight className="h-5 w-5 text-muted-foreground transition-all group-hover:translate-x-1 group-hover:text-primary" />
                    </Link>
                  ) : (
                    <>
                      <h3 className="text-sm font-semibold">Class results</h3>
                      <p className="mt-1 text-sm text-muted-foreground">
                        Available once every subject&apos;s scores are in for this class.
                      </p>
                    </>
                  )}
                </div>

                <div className="mt-4 border-t pt-4">
                  <h3 className="text-sm font-semibold">
                    Subject Progress
                  </h3>

                  <ul className="mt-2 divide-y">
                    {mock.subjectCompletion.map((subject) => (
                      <li
                        key={subject.subjectId}
                        className="flex items-center justify-between py-2 text-sm"
                      >
                        <span>
                          {subject.subjectName}
                        </span>

                        <span className="text-muted-foreground">
                          {subject.submittedCount} / {subject.totalStudents}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

              </div>
            );

          })}
        </div>
      )}

    </div>
  );
}
