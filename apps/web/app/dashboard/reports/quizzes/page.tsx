"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";

import { getAdminQuizSubjects, type AdminQuizSubjects } from "@/services/insights.service";
import { PageLoader } from "@/components/ui/page-loader";
import { ScoreRing } from "@/components/ui/score-ring";
import { errorMessage } from "@/lib/errors";

export default function AdminQuizSubjectsPage() {
  const [data, setData] = useState<AdminQuizSubjects | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    getAdminQuizSubjects()
      .then(setData)
      .catch((err) => setError(errorMessage(err, "Failed to load quizzes.")));
  }, []);

  if (error) return <div className="p-4 text-destructive sm:p-6 lg:p-8">{error}</div>;
  if (!data) return <PageLoader label="Loading quizzes…" />;

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <Link href="/dashboard/reports" className="ep-back">
        <ArrowLeft className="h-4 w-4" /> Reports
      </Link>

      <h1 className="mt-5 text-3xl font-bold tracking-tight">Quizzes published</h1>
      <p className="mt-1 text-muted-foreground">
        {data.totalPublished} quiz{data.totalPublished === 1 ? "" : "zes"} across all subjects. Open a subject to see each quiz.
      </p>

      {data.subjects.length === 0 ? (
        <p className="ep-card mt-6 p-6 text-sm text-muted-foreground">No quizzes have been published yet.</p>
      ) : (
        <div className="ep-stagger mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {data.subjects.map((s) => (
            <Link key={s.subjectId} href={`/dashboard/reports/quizzes/${s.subjectId}`} className="ep-card group flex items-center gap-4 p-5">
              <div className="min-w-0 flex-1">
                <h2 className="truncate text-lg font-semibold">{s.subjectName}</h2>
                <p className="mt-1 text-3xl font-bold tabular-nums">{s.quizzesPublished}</p>
                <p className="text-sm text-muted-foreground">
                  quiz{s.quizzesPublished === 1 ? "" : "zes"} · {s.submissions} submission{s.submissions === 1 ? "" : "s"}
                </p>
              </div>
              <div className="flex flex-col items-center gap-1">
                {s.averageScore === null ? (
                  <span className="flex h-14 w-14 items-center justify-center rounded-full border text-xs text-muted-foreground">—</span>
                ) : (
                  <ScoreRing percent={s.averageScore} size={56} stroke={5} />
                )}
                <span className="text-xs text-muted-foreground">Average</span>
              </div>
              <ArrowRight className="h-5 w-5 shrink-0 text-muted-foreground transition-all group-hover:translate-x-1 group-hover:text-primary" />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
