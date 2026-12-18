"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";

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
        Pick a subject to enter its scores, or open the class results.
      </p>

      {mocks.length === 0 ? (
        <p className="mt-6 text-sm text-muted-foreground">
          No Mocks have been set up for this class yet.
        </p>
      ) : (
        <div className="ep-stagger mt-6 grid gap-4 md:grid-cols-2">
          {/* Newest mock first, so the one being entered is at the top. */}
          {[...mocks].reverse().map((mock) => {

            const formattedDate = formatDate(mock.date);

            return (
              <article
                key={mock.mockId}
                className="ep-card flex flex-col p-5"
              >

                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-wide text-brand">
                      Mock {mock.mockNumber}
                    </p>
                    <h2 className="mt-0.5 text-lg font-semibold leading-snug">
                      {mock.name}
                    </h2>
                    {formattedDate && (
                      <p className="mt-0.5 text-sm text-muted-foreground">
                        {formattedDate}
                      </p>
                    )}
                  </div>

                  <StatusBadge
                    label={mock.finalized ? "Complete" : mock.isActive ? "Active" : "Inactive"}
                    tone={mock.finalized || mock.isActive ? "green" : "gray"}
                  />
                </div>

                <div className="mt-4">
                  <h3 className="text-sm font-semibold">
                    Enter scores
                  </h3>

                  {mock.mySubjects.length === 0 ? (
                    <p className="mt-1 text-sm text-muted-foreground">
                      None of your subjects are in this Mock.
                    </p>
                  ) : (
                    <ul className="mt-2 flex flex-wrap gap-2">
                      {mock.mySubjects.map((subject) => {
                        const done = subject.totalStudents > 0 && subject.submittedCount >= subject.totalStudents;
                        return (
                          <li key={subject.subjectId}>
                            <Link
                              href={`/teacher/bece-pulse/classes/${classId}/mocks/${mock.mockId}/subjects/${subject.subjectId}`}
                              className="ep-btn-outline inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-medium"
                              title={`${subject.submittedCount} of ${subject.totalStudents} students entered`}
                            >
                              {done && <Check className="h-3.5 w-3.5" />}
                              {subject.subjectName}
                              {!done && (
                                <span className="text-xs opacity-70">
                                  {subject.submittedCount}/{subject.totalStudents}
                                </span>
                              )}
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>

                <div className="mt-auto pt-4">
                  <div className="border-t pt-3">
                    {mock.finalized ? (
                      <Link
                        href={`/teacher/bece-pulse/classes/${classId}/mocks/${mock.mockId}/results`}
                        className="group -mx-3 flex items-center justify-between rounded-lg px-3 py-2 transition-colors hover:bg-brand-soft/60"
                      >
                        <span className="text-sm font-semibold">Class results</span>
                        <ArrowRight className="h-5 w-5 text-muted-foreground transition-all group-hover:translate-x-1 group-hover:text-primary" />
                      </Link>
                    ) : (
                      <p className="py-2 text-sm text-muted-foreground">
                        Class results open once every subject&apos;s scores are in.
                      </p>
                    )}
                  </div>
                </div>

              </article>
            );

          })}
        </div>
      )}

    </div>
  );
}
