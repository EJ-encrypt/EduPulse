"use client";
import { TOPIC_LEVEL } from "@/lib/topic-level";
import { errorMessage } from "@/lib/errors";

import { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";

import {
  getSchoolPerformanceIntelligence,
  getStudentPerformanceIntelligence,
  type AdminSchoolPerformanceIntelligence,
  type AdminStudentPerformanceIntelligence,
  type AdminPerformanceSubject,
} from "@/services/admin-performance-intelligence.service";
import type { PerformanceClassification, PerformanceTrend } from "@/services/students.service";
import { PageLoader } from "@/components/ui/page-loader";
import { cn } from "@/lib/utils";

const CLASSIFICATION_LABEL: Record<PerformanceClassification, string> = {
  STRONG: TOPIC_LEVEL.STRONG.label,
  PROFICIENT: TOPIC_LEVEL.PROFICIENT.label,
  DEVELOPING: TOPIC_LEVEL.DEVELOPING.label,
  WEAK: TOPIC_LEVEL.WEAK.label,
  INSUFFICIENT_DATA: TOPIC_LEVEL.INSUFFICIENT_DATA.label,
};

const CLASSIFICATION_TONE: Record<PerformanceClassification, string> = {
  STRONG: TOPIC_LEVEL.STRONG.badge,
  PROFICIENT: TOPIC_LEVEL.PROFICIENT.badge,
  DEVELOPING: TOPIC_LEVEL.DEVELOPING.badge,
  WEAK: TOPIC_LEVEL.WEAK.badge,
  INSUFFICIENT_DATA: TOPIC_LEVEL.INSUFFICIENT_DATA.badge,
};

// Bar colours follow the same four levels, best first.
const LEVELS: { key: "strongCount" | "proficientCount" | "developingCount" | "weakCount"; label: string; bar: string }[] = [
  { key: "strongCount", label: TOPIC_LEVEL.STRONG.label, bar: TOPIC_LEVEL.STRONG.bar },
  { key: "proficientCount", label: TOPIC_LEVEL.PROFICIENT.label, bar: TOPIC_LEVEL.PROFICIENT.bar },
  { key: "developingCount", label: TOPIC_LEVEL.DEVELOPING.label, bar: TOPIC_LEVEL.DEVELOPING.bar },
  { key: "weakCount", label: TOPIC_LEVEL.WEAK.label, bar: TOPIC_LEVEL.WEAK.bar },
];

function Badge({ classification }: { classification: PerformanceClassification }) {
  return (
    <span className={cn("whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium", CLASSIFICATION_TONE[classification])}>
      {CLASSIFICATION_LABEL[classification]}
    </span>
  );
}

function trendText(trend: PerformanceTrend) {
  if (trend === "IMPROVING") return "↗ Improving";
  if (trend === "DECLINING") return "↘ Declining";
  if (trend === "STABLE") return "→ Stable";
  return null;
}

function barColour(percent: number) {
  return percent >= 70 ? "bg-brand" : percent >= 50 ? "bg-amber-500" : "bg-destructive";
}

/** A score with a thin bar under it, fixed width so rows line up. */
function ScoreBar({ value }: { value: number | null }) {
  if (value === null) return <span className="text-xs text-muted-foreground">No data</span>;
  return (
    <div className="w-full">
      <span className="text-sm font-semibold tabular-nums">{Math.round(value)}%</span>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
        <div className={cn("h-full rounded-full", barColour(value))} style={{ width: `${Math.max(3, value)}%` }} />
      </div>
    </div>
  );
}

function SubjectCard({ subject }: { subject: AdminPerformanceSubject }) {
  const [open, setOpen] = useState(false);
  const trend = subject.classification !== "INSUFFICIENT_DATA" ? trendText(subject.trend) : null;

  return (
    <li className="ep-card overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="grid w-full grid-cols-[minmax(0,1fr)_6rem_auto] items-center gap-4 px-5 py-4 text-left transition-colors hover:bg-brand-soft/40"
      >
        <span className="min-w-0">
          <span className="block truncate font-semibold">{subject.subjectName}</span>
          <span className="block text-xs text-muted-foreground">
            {subject.topics.length} topic{subject.topics.length === 1 ? "" : "s"} · {subject.studentsWithEvidence} students
            {trend && <> · {trend}</>}
          </span>
        </span>
        <ScoreBar value={subject.performance} />
        <span className="flex items-center gap-2">
          <span className="hidden sm:inline">
            <Badge classification={subject.classification} />
          </span>
          <ChevronDown className={cn("h-4 w-4 text-muted-foreground transition-transform", open && "rotate-180 text-primary")} />
        </span>
      </button>

      {open && subject.topics.length > 0 && (
        <ul className="divide-y border-t bg-muted/30">
          {subject.topics.map((topic) => (
            <li key={topic.topicId} className="grid grid-cols-[minmax(0,1fr)_6rem_auto] items-center gap-4 px-5 py-2.5 text-sm">
              <span className="min-w-0 truncate">{topic.topicName}</span>
              <ScoreBar value={topic.performance} />
              <Badge classification={topic.classification} />
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

function StudentDetail({ studentId }: { studentId: string }) {
  const [detail, setDetail] = useState<AdminStudentPerformanceIntelligence | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    getStudentPerformanceIntelligence(studentId)
      .then((d) => !cancelled && setDetail(d))
      .catch((err) => !cancelled && setError(errorMessage(err, "Failed to load this student.")));
    return () => {
      cancelled = true;
    };
  }, [studentId]);

  if (error) return <p className="px-5 py-3 text-sm text-destructive">{error}</p>;
  if (!detail) return <p className="px-5 py-3 text-sm text-muted-foreground">Loading…</p>;

  return (
    <div className="grid gap-5 border-t bg-muted/30 px-5 py-4 md:grid-cols-2">
      <div>
        <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Subjects</h4>
        <ul className="mt-2 space-y-2">
          {detail.subjects.map((s) => (
            <li key={s.subjectId} className="grid grid-cols-[minmax(0,1fr)_6rem] items-center gap-3 text-sm">
              <span className="truncate">{s.subjectName}</span>
              <ScoreBar value={s.performance} />
            </li>
          ))}
        </ul>
      </div>
      <div>
        <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Topics to work on</h4>
        {detail.focusAreas.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">No specific topics right now.</p>
        ) : (
          <ul className="mt-2 space-y-1.5 text-sm">
            {detail.focusAreas.slice(0, 6).map((a) => (
              <li key={a.topicId} className="flex items-center justify-between gap-3">
                <span className="min-w-0 truncate">
                  {a.topicName} <span className="text-xs text-muted-foreground">· {a.subjectName}</span>
                </span>
                <span className="shrink-0 font-medium tabular-nums">{Math.round(a.performance)}%</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

/** Topic strengths across the school (Reports → Topic performance). */
export function SchoolPerformanceView() {
  const [data, setData] = useState<AdminSchoolPerformanceIntelligence | null>(null);
  const [error, setError] = useState("");
  const [openStudent, setOpenStudent] = useState<string | null>(null);

  useEffect(() => {
    getSchoolPerformanceIntelligence()
      .then(setData)
      .catch((err) => setError(errorMessage(err, "Failed to load performance.")));
  }, []);

  if (error) return <p className="text-destructive">{error}</p>;
  if (!data) return <PageLoader label="Loading performance…" />;

  const o = data.overview;
  const assessed = LEVELS.reduce((n, l) => n + o[l.key], 0);

  return (
    <div>
      <p className="text-muted-foreground">How students are doing topic by topic, from quiz results across {data.school.schoolName}.</p>

      {data.subjects.length === 0 ? (
        <p className="ep-card mt-6 p-6 text-sm text-muted-foreground">
          Nothing to show yet. This page fills in once students start submitting quizzes.
        </p>
      ) : (
        <>
          {/* Overview: how many topics sit at each level. */}
          <section className="ep-card mt-6 p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-semibold">Topics assessed</h2>
              <p className="text-sm text-muted-foreground">
                {o.assessedTopicCount} topics · {o.totalStudents} students
              </p>
            </div>
            {assessed > 0 && (
              <div className="mt-4 flex h-3 overflow-hidden rounded-full bg-muted">
                {LEVELS.map((l) =>
                  o[l.key] ? (
                    <div key={l.key} className={cn("h-full", l.bar)} style={{ width: `${(o[l.key] / assessed) * 100}%` }} title={`${l.label}: ${o[l.key]}`} />
                  ) : null,
                )}
              </div>
            )}
            <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {LEVELS.map((l) => (
                <div key={l.key} className="rounded-lg bg-muted/50 px-3 py-2">
                  <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <span className={cn("h-2 w-2 rounded-full", l.bar)} /> {l.label}
                  </dt>
                  <dd className="mt-0.5 text-xl font-bold tabular-nums">{o[l.key]}</dd>
                </div>
              ))}
            </dl>
          </section>

          <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
            {/* Subjects, open one to see its topics. */}
            <section>
              <h2 className="text-lg font-semibold">Subjects</h2>
              <p className="text-sm text-muted-foreground">Open a subject to see each topic.</p>
              <ul className="mt-3 space-y-3">
                {data.subjects.map((s) => (
                  <SubjectCard key={s.subjectId} subject={s} />
                ))}
              </ul>
            </section>

            <aside className="space-y-6">
              <section className="ep-card p-5">
                <h2 className="font-semibold">Topics to focus on</h2>
                {data.focusAreas.length === 0 ? (
                  <p className="mt-2 text-sm text-muted-foreground">No school-wide weak topics right now.</p>
                ) : (
                  <ol className="mt-3 space-y-3">
                    {data.focusAreas.slice(0, 5).map((a, i) => (
                      <li key={`${a.subjectId}-${a.topicId}`} className="flex gap-3 text-sm">
                        <span className="mt-0.5 text-xs font-semibold text-muted-foreground">{i + 1}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium">{a.topicName}</span>
                          <span className="block text-xs text-muted-foreground">{a.subjectName}</span>
                        </span>
                        <span className={cn("shrink-0 font-semibold tabular-nums", a.classification === "WEAK" ? "text-destructive" : "text-amber-600 dark:text-amber-400")}>
                          {Math.round(a.performance)}%
                        </span>
                      </li>
                    ))}
                  </ol>
                )}
              </section>

              <section className="ep-card p-5">
                <h2 className="font-semibold">Strongest topics</h2>
                {data.strongAreas.length === 0 ? (
                  <p className="mt-2 text-sm text-muted-foreground">No topics have reached Strong yet.</p>
                ) : (
                  <ul className="mt-3 space-y-3">
                    {data.strongAreas.slice(0, 5).map((a) => (
                      <li key={`${a.subjectId}-${a.topicId}`} className="flex gap-3 text-sm">
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium">{a.topicName}</span>
                          <span className="block text-xs text-muted-foreground">{a.subjectName}</span>
                        </span>
                        <span className="shrink-0 font-semibold tabular-nums text-brand-strong">{Math.round(a.performance)}%</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </aside>
          </div>

          <section className="mt-8">
            <h2 className="text-lg font-semibold">Students needing attention</h2>
            <p className="text-sm text-muted-foreground">Students with several weak or developing topics. Open one to see where they struggle.</p>
            {data.studentsNeedingAttention.length === 0 ? (
              <p className="ep-card mt-3 p-5 text-sm text-muted-foreground">No students need extra attention right now.</p>
            ) : (
              <ul className="ep-card mt-3 divide-y overflow-hidden">
                {data.studentsNeedingAttention.map((st) => {
                  const open = openStudent === st.studentId;
                  return (
                    <li key={st.studentId}>
                      <button
                        type="button"
                        onClick={() => setOpenStudent(open ? null : st.studentId)}
                        aria-expanded={open}
                        className="grid w-full grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-4 px-5 py-3 text-left text-sm transition-colors hover:bg-brand-soft/40"
                      >
                        <span className="min-w-0">
                          <span className="block truncate font-medium">{st.studentName}</span>
                          <span className="block text-xs text-muted-foreground">
                            {[st.className, st.studentCode].filter(Boolean).join(" · ")}
                          </span>
                        </span>
                        <span className="hidden text-xs text-muted-foreground sm:block">
                          {st.weakTopicCount} need work · {st.developingTopicCount} developing
                        </span>
                        <span className="flex items-center gap-2">
                          <span
                            className={cn(
                              "whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium",
                              st.attentionTier === "HIGH" ? "bg-destructive/10 text-destructive" : "bg-amber-500/15 text-amber-700 dark:text-amber-300",
                            )}
                          >
                            {st.attentionTier === "HIGH" ? "High" : "Medium"}
                          </span>
                          <ChevronDown className={cn("h-4 w-4 text-muted-foreground transition-transform", open && "rotate-180 text-primary")} />
                        </span>
                      </button>
                      {open && <StudentDetail studentId={st.studentId} />}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
