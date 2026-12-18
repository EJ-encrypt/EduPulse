"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Award, BookOpenCheck, ClipboardList, Target, Users } from "lucide-react";

import { getTeacherClassSubject, type TeacherClassSubject, type TopicStatus } from "@/services/insights.service";
import { Skeleton } from "@/components/ui/page-loader";
import { ScoreRing } from "@/components/ui/score-ring";
import { CountUp } from "@/components/ui/count-up";
import { cn } from "@/lib/utils";
import { errorMessage } from "@/lib/errors";

const BAR: Record<TopicStatus, string> = {
  weak: "bg-destructive",
  developing: "bg-amber-500",
  strong: "bg-primary",
  not_enough_data: "bg-muted-foreground/40",
};

/** Real figures for one class + subject on the teacher dashboard. */
export function ClassInsights({ classId, subjectId }: { classId: string; subjectId: string }) {
  const key = `${classId}:${subjectId}`;
  const [result, setResult] = useState<{ key: string; data?: TeacherClassSubject; error?: string } | null>(null);

  useEffect(() => {
    getTeacherClassSubject(classId, subjectId)
      .then((d) => setResult({ key, data: d }))
      .catch((err) => setResult({ key, error: errorMessage(err, "Failed to load class figures.") }));
  }, [classId, subjectId, key]);

  // Ignore results that belong to a previously selected class/subject.
  const current = result?.key === key ? result : null;
  const data = current?.data ?? null;
  const error = current?.error ?? "";

  if (error) return <p className="mt-6 text-sm text-destructive">{error}</p>;
  if (!data) {
    return (
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-28" />
        ))}
      </div>
    );
  }

  const stats = [
    { icon: Users, label: "Students", value: data.studentCount, suffix: "" },
    { icon: ClipboardList, label: "Quizzes published", value: data.quizzesPublished, suffix: "" },
    { icon: Target, label: "Quiz participation", value: data.participationRate, suffix: "%" },
    { icon: BookOpenCheck, label: "Practice this week", value: data.practice.sessionsThisWeek, suffix: " sessions" },
  ];

  return (
    <div className="mt-6 space-y-6">
      <div className="ep-card flex flex-wrap items-center gap-6 p-6">
        <ScoreRing
          percent={data.averageScore ?? 0}
          size={88}
          stroke={8}
          label={<span className="text-lg font-bold">{data.averageScore === null ? "—" : `${data.averageScore}%`}</span>}
        />
        <div className="min-w-0 flex-1">
          <p className="text-sm text-muted-foreground">Class average on quizzes</p>
          <p className="text-xl font-semibold">
            {data.className} · {data.subjectName}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {data.submissions} submission{data.submissions === 1 ? "" : "s"} across {data.quizzesPublished} quiz
            {data.quizzesPublished === 1 ? "" : "zes"}
          </p>
        </div>
        {data.latestMock && (
          <div className="rounded-xl bg-brand-soft/60 px-4 py-3 text-sm">
            <p className="text-xs uppercase tracking-wide text-brand-strong">{data.latestMock.name}</p>
            <p className="mt-1">
              Subject average grade <span className="font-semibold">{data.latestMock.subjectAverageGrade ?? "—"}</span>
            </p>
            <p>
              Class average aggregate <span className="font-semibold">{data.latestMock.classAverageAggregate}</span>
            </p>
          </div>
        )}
      </div>

      <div className="ep-stagger grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="ep-card p-5">
            <s.icon className="h-4 w-4 text-brand" />
            <p className="mt-2 text-2xl font-bold">
              <CountUp value={s.value} suffix={s.suffix} />
            </p>
            <p className="text-xs text-muted-foreground">{s.label}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="ep-card p-6">
          <h3 className="font-semibold">Topics by accuracy</h3>
          {data.topics.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">Topic results appear once students answer quiz questions tagged with a topic.</p>
          ) : (
            <ul className="mt-4 space-y-3">
              {data.topics.slice(0, 6).map((t) => (
                <li key={t.topic}>
                  <div className="flex justify-between text-sm">
                    <span>{t.topic}</span>
                    <span className="font-semibold">{t.accuracy}%</span>
                  </div>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-muted">
                    <div className={cn("h-full rounded-full transition-[width] duration-700", BAR[t.status])} style={{ width: `${Math.max(2, t.accuracy)}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="ep-card p-6">
          <h3 className="font-semibold">Recent quizzes</h3>
          {data.recentQuizzes.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">No published quizzes yet.</p>
          ) : (
            <ul className="mt-3 divide-y">
              {data.recentQuizzes.map((q) => (
                <li key={q.quizId}>
                  <Link href={`/teacher/quizzes/${q.quizId}`} className="flex items-center gap-3 py-3 transition-colors hover:text-brand">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{q.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {q.submissions}/{data.studentCount} submitted · {new Date(q.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                    <span className="text-sm font-semibold">{q.average === null ? "—" : `${q.average}%`}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="ep-card p-6">
          <h3 className="flex items-center gap-2 font-semibold">
            <Award className="h-4 w-4 text-brand" /> Top performers
          </h3>
          <StudentList rows={data.topStudents} empty="No quiz results yet." />
        </section>

        <section className="ep-card p-6">
          <h3 className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="h-4 w-4 text-amber-500" /> Needs support
          </h3>
          <StudentList rows={data.needsSupport} empty="No one is below 50% right now." />
        </section>
      </div>
    </div>
  );
}

function StudentList({ rows, empty }: { rows: TeacherClassSubject["topStudents"]; empty: string }) {
  if (!rows.length) return <p className="mt-3 text-sm text-muted-foreground">{empty}</p>;
  return (
    <ul className="mt-3 divide-y">
      {rows.map((s) => (
        <li key={s.studentId} className="flex items-center justify-between py-2.5 text-sm">
          <span>
            {s.name} <span className="text-xs text-muted-foreground">{s.studentCode}</span>
          </span>
          <span className={cn("font-semibold", s.average === null && "text-muted-foreground")}>
            {s.average === null ? "No quizzes taken" : `${s.average}%`}
          </span>
        </li>
      ))}
    </ul>
  );
}
