"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ChevronDown } from "lucide-react";

import { getAdminQuizSubjectDetail, type AdminQuizRow, type AdminQuizSubjectDetail } from "@/services/insights.service";
import { PageLoader } from "@/components/ui/page-loader";
import { cn } from "@/lib/utils";
import { errorMessage } from "@/lib/errors";

function scoreTone(percent: number) {
  return percent >= 70 ? "text-brand-strong" : percent >= 50 ? "text-amber-600 dark:text-amber-400" : "text-destructive";
}

function QuizCard({ quiz }: { quiz: AdminQuizRow }) {
  const [open, setOpen] = useState(false);
  const total = quiz.participated + quiz.notParticipated;

  return (
    <li className="ep-card overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-5 py-4 text-left transition-colors hover:bg-brand-soft/40 sm:grid-cols-[minmax(0,1fr)_8rem_8rem_5rem_1.25rem]"
      >
        <span className="min-w-0">
          <span className="block text-xs font-semibold uppercase tracking-wide text-brand">
            Quiz {quiz.number} · {quiz.className}
          </span>
          <span className="block truncate font-semibold">{quiz.title}</span>
          <span className="block truncate text-xs text-muted-foreground">
            {quiz.teacherName} · {new Date(quiz.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
          </span>
        </span>

        <span className="hidden text-sm sm:block">
          <span className="block font-semibold tabular-nums">{quiz.participated} of {total}</span>
          <span className="block text-xs text-muted-foreground">took it</span>
        </span>
        <span className="hidden text-sm sm:block">
          <span className={cn("block font-semibold tabular-nums", quiz.notParticipated > 0 && "text-destructive")}>{quiz.notParticipated}</span>
          <span className="block text-xs text-muted-foreground">did not take it</span>
        </span>
        <span className="hidden text-right text-sm sm:block">
          <span className={cn("block font-semibold tabular-nums", quiz.averageScore !== null && scoreTone(quiz.averageScore))}>
            {quiz.averageScore === null ? "—" : `${quiz.averageScore}%`}
          </span>
          <span className="block text-xs text-muted-foreground">average</span>
        </span>

        <span className="flex items-center gap-3">
          <span className="text-xs text-muted-foreground sm:hidden">
            {quiz.participated}/{total} took it
          </span>
          <ChevronDown className={cn("h-4 w-4 text-muted-foreground transition-transform", open && "rotate-180 text-primary")} />
        </span>
      </button>

      {open && (
        <div className="border-t bg-muted/30">
          {quiz.students.length === 0 ? (
            <p className="px-5 py-4 text-sm text-muted-foreground">There are no students in this class.</p>
          ) : (
            <ol className="divide-y">
              {quiz.students.map((st, i) => (
                <li key={`${st.studentId}-${i}`} className="grid grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-3 px-5 py-2.5 text-sm">
                  <span className="text-xs tabular-nums text-muted-foreground">{i + 1}</span>
                  <span className="min-w-0">
                    <span className={cn("block truncate", st.percent === null && "text-muted-foreground")}>{st.name}</span>
                    <span className="block text-xs text-muted-foreground">
                      {st.studentId ?? "—"}
                      {st.pendingMarking && " · theory answers waiting for marking"}
                    </span>
                  </span>
                  {st.percent === null ? (
                    <span className="w-24 text-right text-muted-foreground">-</span>
                  ) : (
                    <span className="w-24 text-right tabular-nums">
                      <span className={cn("font-semibold", scoreTone(st.percent))}>{st.percent}%</span>
                      <span className="ml-1.5 text-xs text-muted-foreground">
                        {st.score}/{st.totalMarks}
                      </span>
                    </span>
                  )}
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
    </li>
  );
}

export default function AdminQuizSubjectPage() {
  const params = useParams();
  const subjectId = params?.subjectId as string;
  const [data, setData] = useState<AdminQuizSubjectDetail | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!subjectId) return;
    getAdminQuizSubjectDetail(subjectId)
      .then(setData)
      .catch((err) => setError(errorMessage(err, "Failed to load quizzes.")));
  }, [subjectId]);

  const back = (
    <Link href="/dashboard/reports/quizzes" className="ep-back">
      <ArrowLeft className="h-4 w-4" /> All subjects
    </Link>
  );

  if (error) {
    return (
      <div className="p-4 sm:p-6 lg:p-8">
        {back}
        <p className="mt-4 text-destructive">{error}</p>
      </div>
    );
  }
  if (!data) return <PageLoader label="Loading quizzes…" />;

  return (
    <div className="mx-auto max-w-5xl p-4 sm:p-6 lg:p-8">
      {back}
      <h1 className="mt-5 text-3xl font-bold tracking-tight">{data.subjectName} quizzes</h1>
      <p className="mt-1 text-muted-foreground">Newest first. Open a quiz to see every student&apos;s score; students who did not take it are listed last.</p>

      {data.quizzes.length === 0 ? (
        <p className="ep-card mt-6 p-6 text-sm text-muted-foreground">No quizzes have been published in this subject yet.</p>
      ) : (
        <ul className="ep-stagger mt-6 space-y-3">
          {data.quizzes.map((q) => (
            <QuizCard key={q.quizId} quiz={q} />
          ))}
        </ul>
      )}
    </div>
  );
}
