"use client";

import { useEffect, useState } from "react";
import { BookOpenCheck, Users } from "lucide-react";

import api from "@/lib/axios";
import { getTeacherPractice, type TeacherPractice, type TopicStatus } from "@/services/insights.service";
import { PageLoader, Skeleton } from "@/components/ui/page-loader";
import { ScoreRing } from "@/components/ui/score-ring";
import { cn } from "@/lib/utils";
import { errorMessage } from "@/lib/errors";

interface TeacherClass {
  id: string;
  level: string;
  subjects: { id: string; name: string }[];
}

const BAR: Record<TopicStatus, string> = {
  weak: "bg-destructive",
  developing: "bg-amber-500",
  strong: "bg-primary",
  not_enough_data: "bg-muted-foreground/40",
};

function timeAgo(iso: string) {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  return days <= 0 ? "Today" : days === 1 ? "Yesterday" : `${days} days ago`;
}

export default function TeacherPracticePage() {
  const [classes, setClasses] = useState<TeacherClass[] | null>(null);
  const [classId, setClassId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [loaded, setLoaded] = useState<{ key: string; data: TeacherPractice } | null>(null);
  const key = `${classId}:${subjectId}`;
  const data = loaded?.key === key ? loaded.data : null;
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .get("/teachers/my-classes")
      .then((res) => {
        const list: TeacherClass[] = res.data.classes ?? res.data;
        setClasses(list);
        if (list[0]) {
          setClassId(list[0].id);
          setSubjectId(list[0].subjects[0]?.id ?? "");
        }
      })
      .catch((err) => setError(errorMessage(err, "Failed to load your classes.")));
  }, []);

  useEffect(() => {
    if (!classId || !subjectId) return;
    getTeacherPractice(classId, subjectId)
      .then((d) => setLoaded({ key: `${classId}:${subjectId}`, data: d }))
      .catch((err) => setError(errorMessage(err, "Failed to load practice activity.")));
  }, [classId, subjectId]);

  if (error) return <p className="text-destructive">{error}</p>;
  if (!classes) return <PageLoader label="Loading practice activity…" />;

  const current = classes.find((c) => c.id === classId);
  const active = data?.students.filter((s) => s.sessions > 0).length ?? 0;

  return (
    <div className="mx-auto max-w-6xl">
      <h1 className="text-3xl font-bold tracking-tight">Practice activity</h1>
      <p className="mt-1 text-muted-foreground">
        How your students are using past-question practice, and which topics they find hardest.
      </p>

      <div className="mt-6 flex flex-wrap gap-4">
        <label className="text-sm">
          <span className="mb-1.5 block font-medium">Class</span>
          <select
            className="rounded-lg border bg-card px-3 py-2.5"
            value={classId}
            onChange={(e) => {
              const next = classes.find((c) => c.id === e.target.value);
              setClassId(e.target.value);
              setSubjectId(next?.subjects[0]?.id ?? "");
            }}
          >
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.level}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          <span className="mb-1.5 block font-medium">Subject</span>
          <select className="rounded-lg border bg-card px-3 py-2.5" value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
            {current?.subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      {!data ? (
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <Skeleton className="h-64" />
          <Skeleton className="h-64" />
        </div>
      ) : (
        <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_360px]">
          <section className="ep-card overflow-hidden">
            <div className="flex items-center justify-between p-6 pb-3">
              <h2 className="flex items-center gap-2 font-semibold">
                <Users className="h-4 w-4 text-brand" /> Students
              </h2>
              <p className="text-sm text-muted-foreground">
                {active} of {data.students.length} have practised
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-y bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-6 py-2.5 font-medium">Student</th>
                    <th className="px-3 py-2.5 font-medium">Sessions</th>
                    <th className="px-3 py-2.5 font-medium">Questions</th>
                    <th className="px-3 py-2.5 font-medium">Average</th>
                    <th className="px-6 py-2.5 font-medium">Last practised</th>
                  </tr>
                </thead>
                <tbody>
                  {[...data.students]
                    .sort((a, b) => b.sessions - a.sessions || a.name.localeCompare(b.name))
                    .map((s) => (
                      <tr key={s.studentId} className="ep-row border-b last:border-b-0">
                        <td className="px-6 py-3">
                          <p className="font-medium">{s.name}</p>
                          <p className="text-xs text-muted-foreground">{s.studentCode}</p>
                        </td>
                        <td className="px-3 py-3">{s.sessions}</td>
                        <td className="px-3 py-3">{s.questionsAnswered}</td>
                        <td className="px-3 py-3">
                          {s.average === null ? <span className="text-muted-foreground">—</span> : <ScoreRing percent={s.average} size={38} stroke={4} />}
                        </td>
                        <td className="px-6 py-3 text-muted-foreground">{s.lastPractised ? timeAgo(s.lastPractised) : "Not yet"}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="ep-card h-fit p-6">
            <h2 className="flex items-center gap-2 font-semibold">
              <BookOpenCheck className="h-4 w-4 text-brand" /> Topics in practice
            </h2>
            {data.topics.length === 0 ? (
              <p className="mt-3 text-sm text-muted-foreground">No practice answers in {data.subjectName} yet.</p>
            ) : (
              <ul className="mt-4 space-y-4">
                {data.topics.map((t) => (
                  <li key={t.topic}>
                    <div className="flex justify-between text-sm">
                      <span>{t.topic}</span>
                      <span className="font-semibold">{t.accuracy}%</span>
                    </div>
                    <div className="mt-1 h-2 overflow-hidden rounded-full bg-muted">
                      <div className={cn("h-full rounded-full transition-[width] duration-700", BAR[t.status])} style={{ width: `${Math.max(2, t.accuracy)}%` }} />
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {t.answered} answers from {t.students} student{t.students === 1 ? "" : "s"}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
