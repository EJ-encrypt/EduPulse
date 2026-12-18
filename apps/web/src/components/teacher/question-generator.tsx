"use client";
import { errorMessage } from "@/lib/errors";

import { useEffect, useMemo, useState } from "react";
import { Loader2, Shuffle, X } from "lucide-react";

import { drawPastQuestions, getBankOptions, type BankOptions, type DrawnQuestion } from "@/services/quiz.service";
import { cn } from "@/lib/utils";

type Mix = "OBJECTIVE" | "THEORY" | "BOTH";

const MIXES: { value: Mix; label: string }[] = [
  { value: "OBJECTIVE", label: "Objectives" },
  { value: "THEORY", label: "Theory" },
  { value: "BOTH", label: "Both" },
];

export interface GeneratedQuestions {
  questions: DrawnQuestion[];
  objectiveMarks: number;
  theoryMarks: number;
}

/**
 * Fills a quiz from the past-question bank. The subject is the one the
 * teacher picked for the quiz (always one they teach); the teacher chooses
 * the topic, the question type, an optional year and how many questions.
 * The server picks them at random and shuffles them, so repeated quizzes on
 * the same topic differ.
 */
export function QuestionGenerator({
  subjectId,
  excludeIds,
  onAdd,
  onClose,
}: {
  subjectId: string;
  excludeIds: string[];
  onAdd: (result: GeneratedQuestions) => void;
  onClose: () => void;
}) {
  const [options, setOptions] = useState<BankOptions | null>(null);
  const [error, setError] = useState("");
  const [topic, setTopic] = useState("");
  const [mix, setMix] = useState<Mix>("OBJECTIVE");
  const [year, setYear] = useState("");
  const [objectiveCount, setObjectiveCount] = useState("10");
  const [theoryCount, setTheoryCount] = useState("2");
  const [theoryMarks, setTheoryMarks] = useState("5");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getBankOptions(subjectId)
      .then(setOptions)
      .catch((err) => setError(errorMessage(err, "Failed to load the question bank.")));
  }, [subjectId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // How many questions of each kind match the current topic (not year; the
  // server applies both and reports the exact number available).
  const pool = useMemo(() => {
    if (!options) return { objective: 0, theory: 0 };
    const list = topic ? options.topics.filter((t) => t.name === topic) : options.topics;
    return list.reduce((acc, t) => ({ objective: acc.objective + t.objective, theory: acc.theory + t.theory }), {
      objective: 0,
      theory: 0,
    });
  }, [options, topic]);

  const wantObjective = mix !== "THEORY";
  const wantTheory = mix !== "OBJECTIVE";
  const oCount = wantObjective ? Math.max(0, Math.floor(Number(objectiveCount) || 0)) : 0;
  const tCount = wantTheory ? Math.max(0, Math.floor(Number(theoryCount) || 0)) : 0;
  const tMarks = Math.max(1, Math.floor(Number(theoryMarks) || 1));

  async function generate() {
    setBusy(true);
    setError("");
    try {
      const res = await drawPastQuestions({
        subjectId,
        topic: topic || undefined,
        year: year ? Number(year) : undefined,
        objectiveCount: oCount,
        theoryCount: tCount,
        excludeIds,
      });
      const questions = [...res.objective, ...res.theory];
      if (questions.length === 0) {
        setError("No questions match those choices. Try another topic or year.");
        setBusy(false);
        return;
      }
      onAdd({ questions, objectiveMarks: 1, theoryMarks: tMarks });
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string | string[] } } }).response?.data?.message;
      setError(Array.isArray(msg) ? msg.join(" ") : msg || "Could not get questions.");
      setBusy(false);
    }
  }

  const field = "w-full rounded-xl border bg-card px-3 py-2.5 text-sm";

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-6" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Add questions from past papers"
        className="ep-fade-up w-full max-w-xl rounded-t-2xl bg-card shadow-xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b p-5">
          <div>
            <h2 className="text-lg font-semibold">Add questions from past papers</h2>
            <p className="mt-0.5 text-sm text-muted-foreground">
              Subject: <span className="font-medium text-foreground">{options?.subjectName ?? "…"}</span>
            </p>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 hover:bg-muted" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>

        {!options && !error ? (
          <p className="p-5 text-sm text-muted-foreground">Loading the question bank…</p>
        ) : options && options.topics.length === 0 ? (
          <p className="p-5 text-sm text-muted-foreground">
            There are no past questions for {options.subjectName} yet. Your school administrator can upload them under
            Past Questions.
          </p>
        ) : options ? (
          <div className="space-y-5 p-5">
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium">Topic</span>
              <select value={topic} onChange={(e) => setTopic(e.target.value)} className={field}>
                <option value="">All topics</option>
                {options.topics.map((t) => (
                  <option key={t.name} value={t.name}>
                    {t.name} ({t.objective} objective, {t.theory} theory)
                  </option>
                ))}
              </select>
            </label>

            <div className="text-sm">
              <span className="mb-1.5 block font-medium">Question type</span>
              <div className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1">
                {MIXES.map((m) => (
                  <button
                    key={m.value}
                    onClick={() => setMix(m.value)}
                    className={cn(
                      "rounded-lg px-3 py-2 font-medium transition-all",
                      mix === m.value ? "bg-card text-foreground shadow-sm ring-1 ring-border" : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <label className="block text-sm">
              <span className="mb-1.5 block font-medium">Year</span>
              <select value={year} onChange={(e) => setYear(e.target.value)} className={field}>
                <option value="">Any year</option>
                {options.years.map((y) => (
                  <option key={y.year} value={y.year}>
                    BECE {y.year}
                  </option>
                ))}
              </select>
            </label>

            <div className="grid gap-4 sm:grid-cols-2">
              {wantObjective && (
                <label className="block text-sm">
                  <span className="mb-1.5 block font-medium">Number of objective questions</span>
                  <input type="number" min={1} max={100} value={objectiveCount} onChange={(e) => setObjectiveCount(e.target.value)} className={field} />
                  <span className="mt-1 block text-xs text-muted-foreground">{pool.objective} in the bank for this topic</span>
                </label>
              )}
              {wantTheory && (
                <label className="block text-sm">
                  <span className="mb-1.5 block font-medium">Number of theory questions</span>
                  <input type="number" min={1} max={30} value={theoryCount} onChange={(e) => setTheoryCount(e.target.value)} className={field} />
                  <span className="mt-1 block text-xs text-muted-foreground">{pool.theory} in the bank for this topic</span>
                </label>
              )}
              {wantTheory && (
                <label className="block text-sm">
                  <span className="mb-1.5 block font-medium">Marks per theory question</span>
                  <input type="number" min={1} max={100} value={theoryMarks} onChange={(e) => setTheoryMarks(e.target.value)} className={field} />
                </label>
              )}
            </div>

            <p className="flex items-start gap-2 rounded-xl bg-brand-soft/60 p-3 text-xs text-brand-strong">
              <Shuffle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              Questions are picked at random and shuffled, so each quiz you set is different. You can edit or remove any
              of them afterwards.
            </p>
          </div>
        ) : null}

        {error && <p className="px-5 pb-2 text-sm text-destructive">{error}</p>}

        <div className="flex justify-end gap-2 border-t p-4">
          <button onClick={onClose} className="ep-btn-outline rounded-lg px-4 py-2 font-medium text-sm">
            Cancel
          </button>
          <button
            onClick={generate}
            disabled={busy || !options || options.topics.length === 0 || oCount + tCount === 0}
            className="ep-btn inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm disabled:opacity-50"
          >
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            Add {oCount + tCount} question{oCount + tCount === 1 ? "" : "s"}
          </button>
        </div>
      </div>
    </div>
  );
}
