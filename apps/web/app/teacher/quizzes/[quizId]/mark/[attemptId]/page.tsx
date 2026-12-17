"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, BookOpenCheck } from "lucide-react";

import { getAttemptForMarking, saveMarks, type AttemptForMarking } from "@/services/quiz.service";
import { useApp } from "@/components/providers/app-providers";
import { PageLoader } from "@/components/ui/page-loader";

interface Draft {
  awardedMarks: string;
  feedback: string;
}

export default function MarkAttemptPage() {
  const { quizId, attemptId } = useParams<{ quizId: string; attemptId: string }>();
  const router = useRouter();
  const { notify } = useApp();
  const [data, setData] = useState<AttemptForMarking | null>(null);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getAttemptForMarking(attemptId)
      .then((d) => {
        setData(d);
        setDrafts(
          Object.fromEntries(
            d.questions.map((q) => [
              q.questionId,
              { awardedMarks: q.awardedMarks === null ? "" : String(q.awardedMarks), feedback: q.feedback ?? "" },
            ]),
          ),
        );
      })
      .catch((err) => setError(err.response?.data?.message || "Failed to load this submission."));
  }, [attemptId]);

  if (error) return <p className="text-destructive">{error}</p>;
  if (!data) return <PageLoader label="Loading answers…" />;

  const problems = data.questions.filter((q) => {
    const v = drafts[q.questionId]?.awardedMarks ?? "";
    if (v === "") return false;
    const n = Number(v);
    return !Number.isInteger(n) || n < 0 || n > q.marks;
  });
  const entered = data.questions.filter((q) => (drafts[q.questionId]?.awardedMarks ?? "") !== "");

  async function save() {
    if (!data || problems.length) return;
    setSaving(true);
    try {
      const res = await saveMarks(
        attemptId,
        entered.map((q) => ({
          questionId: q.questionId,
          awardedMarks: Number(drafts[q.questionId].awardedMarks),
          feedback: drafts[q.questionId].feedback || undefined,
        })),
      );
      notify(
        res.pendingMarking
          ? `Saved. Score so far ${res.score}/${res.totalMarks}; some answers still need marks.`
          : `Marked. ${data.student} scored ${res.score}/${res.totalMarks}.`,
      );
      router.push(`/teacher/quizzes/${quizId}`);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string | string[] } } }).response?.data?.message;
      notify(Array.isArray(msg) ? msg.join(" ") : msg || "Could not save marks.", "error");
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl">
      <Link href={`/teacher/quizzes/${quizId}`} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:underline">
        <ArrowLeft className="h-4 w-4" /> Back to results
      </Link>

      <div className="ep-card mt-4 p-6">
        <p className="text-sm text-muted-foreground">{data.quizTitle}</p>
        <h1 className="mt-1 text-2xl font-bold">
          Mark written answers · {data.student}
          {data.studentCode && <span className="ml-2 text-base font-normal text-muted-foreground">{data.studentCode}</span>}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Current score {data.score ?? 0}/{data.totalMarks}
          {data.pendingMarking ? " (objective questions only, until you finish marking)" : ""}.
        </p>
      </div>

      <div className="mt-6 space-y-4">
        {data.questions.map((q, i) => {
          const d = drafts[q.questionId] ?? { awardedMarks: "", feedback: "" };
          const bad = problems.includes(q);
          return (
            <section key={q.questionId} className="ep-card p-6">
              <p className="text-sm text-muted-foreground">
                Theory question {i + 1} · {q.marks} marks
              </p>
              <p className="mt-1 whitespace-pre-line text-lg font-medium">{q.question}</p>

              <div className="mt-4 grid gap-4 lg:grid-cols-2">
                <div>
                  <p className="text-sm font-medium">Student&apos;s answer</p>
                  <p className="mt-1 min-h-24 whitespace-pre-line rounded-lg bg-muted/50 p-3 text-sm">
                    {q.textAnswer || <span className="text-muted-foreground">No answer given (0 marks).</span>}
                  </p>
                </div>
                <div>
                  <p className="flex items-center gap-1.5 text-sm font-medium">
                    <BookOpenCheck className="h-4 w-4 text-brand" /> Marking guide
                  </p>
                  <p className="mt-1 min-h-24 whitespace-pre-line rounded-lg border border-dashed p-3 text-sm text-muted-foreground">
                    {q.markingGuide || "No marking guide was added for this question."}
                  </p>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-start gap-4">
                <label className="text-sm">
                  <span className="mb-1 block font-medium">Marks</span>
                  <span className="flex items-center gap-2">
                    <input
                      type="number"
                      min={0}
                      max={q.marks}
                      value={d.awardedMarks}
                      onChange={(e) =>
                        setDrafts((prev) => ({ ...prev, [q.questionId]: { ...d, awardedMarks: e.target.value } }))
                      }
                      className={`w-20 rounded-lg border bg-card px-3 py-2 text-center ${bad ? "border-destructive" : ""}`}
                    />
                    <span className="text-muted-foreground">/ {q.marks}</span>
                  </span>
                  {bad && <span className="mt-1 block text-xs text-destructive">Enter a whole number from 0 to {q.marks}.</span>}
                </label>
                <label className="min-w-64 flex-1 text-sm">
                  <span className="mb-1 block font-medium">Comment (optional)</span>
                  <input
                    value={d.feedback}
                    maxLength={2000}
                    onChange={(e) => setDrafts((prev) => ({ ...prev, [q.questionId]: { ...d, feedback: e.target.value } }))}
                    placeholder="e.g. Good method, but check your units."
                    className="w-full rounded-lg border bg-card px-3 py-2"
                  />
                </label>
              </div>
            </section>
          );
        })}
      </div>

      <div className="mt-6 flex items-center justify-between gap-4">
        <p className="text-sm text-muted-foreground">
          {entered.length} of {data.questions.length} answers have marks
        </p>
        <button
          onClick={save}
          disabled={saving || entered.length === 0 || problems.length > 0}
          className="ep-btn rounded-lg px-5 py-2.5 text-sm disabled:opacity-50"
        >
          {saving ? "Saving…" : "Save marks"}
        </button>
      </div>
    </div>
  );
}
