"use client";
import { errorMessage } from "@/lib/errors";

import { useCallback, useEffect, useRef, useState } from "react";
import { Download, FileUp, Library, Trash2, Upload } from "lucide-react";

import {
  deletePastQuestions,
  getPastQuestionSummary,
  importPastQuestions,
  type PastQuestionSummary,
  type PastQuestionUpload,
} from "@/services/past-questions.service";
import { useApp } from "@/components/providers/app-providers";
import { PageLoader } from "@/components/ui/page-loader";

const COLUMNS = [
  "id",
  "kind",
  "subject",
  "topic",
  "year",
  "number",
  "question",
  "optionA",
  "optionB",
  "optionC",
  "optionD",
  "correctAnswer",
  "explanation",
] as const;

const TEMPLATE_ROWS = [
  [
  "bece-2019-mathematics-12",
  "objective",
  "Mathematics",
  "Fractions",
  "2019",
  "12",
  "Simplify 2/3 + 1/4.",
  "3/7",
  "11/12",
  "3/12",
  "5/6",
  "B",
  "Use the LCD 12: 8/12 + 3/12 = 11/12.",
  ],
  [
    "bece-2019-mathematics-theory-2",
    "theory",
    "Mathematics",
    "Fractions",
    "2019",
    "2",
    "A farmer shares 3/4 of his land equally among his 3 children. What fraction of the land does each child get? Show your working.",
    "",
    "",
    "",
    "",
    "",
    "3/4 ÷ 3 = 1/4 (1 mark for method, 1 for division, 1 for answer).",
  ],
];

/** Minimal CSV parser that handles quoted fields, commas and line breaks inside quotes. */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      if (row.some((f) => f.trim() !== "")) rows.push(row);
      row = [];
      field = "";
    } else field += ch;
  }
  row.push(field);
  if (row.some((f) => f.trim() !== "")) rows.push(row);
  return rows;
}

function toAnswer(value: unknown): number {
  const v = String(value ?? "").trim().toUpperCase();
  const letter = ["A", "B", "C", "D"].indexOf(v);
  if (letter >= 0) return letter + 1;
  return Number(v);
}

function toOptionalInt(value: unknown): number | null {
  const v = String(value ?? "").trim();
  return v === "" || v === "null" ? null : Number(v);
}

function normalise(raw: Record<string, unknown>): PastQuestionUpload {
  const text = (k: string) => String(raw[k] ?? "").trim();
  const year = toOptionalInt(raw.year);
  const theory = text("kind").toUpperCase() === "THEORY";
  return {
    id: text("id") || undefined,
    kind: theory ? "THEORY" : "OBJECTIVE",
    subject: text("subject"),
    topic: text("topic"),
    year,
    number: toOptionalInt(raw.number),
    question: text("question"),
    optionA: text("optionA"),
    optionB: text("optionB"),
    optionC: text("optionC"),
    optionD: text("optionD"),
    correctAnswer: theory ? 0 : toAnswer(raw.correctAnswer),
    explanation: text("explanation") || null,
    isSample: typeof raw.isSample === "boolean" ? raw.isSample : year === null,
  };
}

function validate(q: PastQuestionUpload, index: number): string | null {
  const where = `Question ${index + 1}${q.id ? ` (${q.id})` : ""}`;
  const theory = q.kind === "THEORY";
  const required = theory
    ? (["subject", "topic", "question"] as const)
    : (["subject", "topic", "question", "optionA", "optionB", "optionC", "optionD"] as const);
  for (const key of required) {
    if (!q[key]) return `${where}: "${key}" is empty.`;
  }
  if (!theory && ![1, 2, 3, 4].includes(q.correctAnswer)) return `${where}: correctAnswer must be A–D (or 1–4).`;
  if (q.year !== null && q.year !== undefined && (!Number.isInteger(q.year) || q.year < 1990 || q.year > 2100))
    return `${where}: year looks wrong.`;
  if (q.number !== null && q.number !== undefined && (!Number.isInteger(q.number) || q.number < 1))
    return `${where}: number must be a whole number.`;
  return null;
}

function parseFile(name: string, text: string): PastQuestionUpload[] {
  if (name.toLowerCase().endsWith(".json")) {
    const data = JSON.parse(text);
    const list = Array.isArray(data) ? data : data.questions;
    if (!Array.isArray(list)) throw new Error("The JSON file must contain a list of questions.");
    return list.map((q: Record<string, unknown>) => normalise(q));
  }
  const rows = parseCsv(text.replace(/^\uFEFF/, ""));
  if (rows.length < 2) throw new Error("The CSV file has no questions under the header row.");
  const header = rows[0].map((h) => h.trim());
  const optional = ["id", "kind", "explanation", "optionA", "optionB", "optionC", "optionD", "correctAnswer"];
  const missing = COLUMNS.filter((c) => !optional.includes(c) && !header.includes(c));
  if (missing.length) throw new Error(`The CSV header is missing: ${missing.join(", ")}.`);
  return rows.slice(1).map((r) => normalise(Object.fromEntries(header.map((h, i) => [h, r[i] ?? ""]))));
}

function downloadTemplate() {
  const quote = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const csv = [COLUMNS.join(","), ...TEMPLATE_ROWS.map((row) => row.map(quote).join(","))].join("\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "past-questions-template.csv";
  a.click();
  URL.revokeObjectURL(url);
}

export default function PastQuestionsPage() {
  const { notify } = useApp();
  const fileRef = useRef<HTMLInputElement>(null);
  const [summary, setSummary] = useState<PastQuestionSummary[] | null>(null);
  const [error, setError] = useState("");
  const [fileName, setFileName] = useState("");
  const [pending, setPending] = useState<PastQuestionUpload[]>([]);
  const [problems, setProblems] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    getPastQuestionSummary()
      .then(setSummary)
      .catch((err) => setError(errorMessage(err, "Failed to load questions.")));
  }, []);
  useEffect(load, [load]);

  async function onFile(file: File) {
    setFileName(file.name);
    setPending([]);
    setProblems([]);
    try {
      const questions = parseFile(file.name, await file.text());
      const errs = questions.map(validate).filter((e): e is string => e !== null);
      setProblems(errs);
      setPending(errs.length ? [] : questions);
    } catch (err) {
      setProblems([err instanceof Error ? err.message : "Could not read the file."]);
    }
  }

  async function upload() {
    setBusy(true);
    try {
      const res = await importPastQuestions(pending);
      notify(`Saved ${res.created} new and ${res.updated} updated questions.`, "success");
      setPending([]);
      setFileName("");
      if (fileRef.current) fileRef.current.value = "";
      load();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string | string[] } } }).response?.data?.message;
      setProblems([Array.isArray(msg) ? msg.join(" ") : msg || "Upload failed."]);
    } finally {
      setBusy(false);
    }
  }

  async function remove(subject: string, topic?: string) {
    const label = topic ? `${subject} – ${topic}` : `all of ${subject}`;
    if (!window.confirm(`Delete your school's questions for ${label}? Students' past practice results are kept.`)) return;
    try {
      const res = await deletePastQuestions(subject, topic);
      notify(`Deleted ${res.deleted} questions.`, "success");
      load();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } }).response?.data?.message;
      notify(msg || "Delete failed.", "error");
    }
  }

  if (error) return <div className="p-4 sm:p-6 lg:p-8 text-destructive">{error}</div>;
  if (!summary) return <PageLoader label="Loading past questions…" />;

  const preview = pending.slice(0, 5);
  const subjects = new Set(pending.map((q) => q.subject));

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <h1 className="text-3xl font-bold tracking-tight">Past questions</h1>
      <p className="mt-1 text-muted-foreground">Upload BECE past questions for your students to practise on the Practice page.</p>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_420px]">
        <section className="ep-card p-6">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <Upload className="h-4 w-4 text-brand" /> Upload questions
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Use a CSV file (from Excel or Google Sheets: File → Save as / Download → CSV) or a JSON file. Uploading the same{" "}
            <code>id</code> again updates that question.
          </p>

          <label className="mt-4 flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed p-8 text-center transition-colors hover:border-brand hover:bg-brand-soft/40">
            <FileUp className="h-8 w-8 text-brand" />
            <span className="font-medium">{fileName || "Choose a .csv or .json file"}</span>
            <span className="text-xs text-muted-foreground">Up to 1000 questions per upload</span>
            <input
              ref={fileRef}
              type="file"
              accept=".csv,.json,text/csv,application/json"
              className="sr-only"
              onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])}
            />
          </label>

          <button onClick={downloadTemplate} className="ep-btn-outline mt-3 inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-medium">
            <Download className="h-4 w-4" /> Download CSV template
          </button>

          {problems.length > 0 && (
            <div className="mt-4 rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
              <p className="font-semibold">Fix these and choose the file again:</p>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                {problems.slice(0, 8).map((p) => (
                  <li key={p}>{p}</li>
                ))}
                {problems.length > 8 && <li>…and {problems.length - 8} more.</li>}
              </ul>
            </div>
          )}

          {pending.length > 0 && (
            <div className="mt-5">
              <p className="text-sm">
                Ready to upload <strong>{pending.length}</strong> questions in {[...subjects].join(", ")}.
              </p>
              <ul className="mt-3 space-y-2">
                {preview.map((q, i) => (
                  <li key={i} className="rounded-lg bg-muted/50 p-3 text-sm">
                    <p className="text-xs text-muted-foreground">
                      {q.subject} · {q.topic}
                      {q.year ? ` · BECE ${q.year}${q.number ? ` Q${q.number}` : ""}` : " · Sample"}
                    </p>
                    <p className="mt-1">{q.question}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {q.kind === "THEORY"
                        ? `Theory${q.explanation ? ` · Marking guide: ${q.explanation}` : ""}`
                        : `Answer: ${"ABCD"[q.correctAnswer - 1]}. ${[q.optionA, q.optionB, q.optionC, q.optionD][q.correctAnswer - 1]}`}
                    </p>
                  </li>
                ))}
              </ul>
              {pending.length > preview.length && (
                <p className="mt-2 text-xs text-muted-foreground">…and {pending.length - preview.length} more.</p>
              )}
              <button onClick={upload} disabled={busy} className="ep-btn mt-4 rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground disabled:opacity-60">
                {busy ? "Uploading…" : `Upload ${pending.length} questions`}
              </button>
            </div>
          )}

          <details className="mt-6 text-sm">
            <summary className="cursor-pointer font-medium">Column guide</summary>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-muted-foreground">
              <li>
                <code>subject</code> must match a subject name, e.g. Mathematics, English Language, Science, Social Studies, R.M.E.
              </li>
              <li>
                <code>topic</code> should match the topic names teachers use, so practice and quiz results line up.
              </li>
              <li>
                <code>kind</code> is <code>objective</code> (the default) or <code>theory</code>. Theory questions leave the
                options and <code>correctAnswer</code> blank and put the marking scheme in <code>explanation</code>. Teachers
                can add them to quizzes; Practice uses objective questions only.
              </li>
              <li>
                <code>correctAnswer</code> is A, B, C or D.
              </li>
              <li>
                <code>year</code> and <code>number</code> are the paper year and question number. Leave both blank for BECE-style questions
                that are not from a real paper.
              </li>
              <li>
                <code>id</code> is optional, but give one (e.g. bece-2019-mathematics-12) if you may want to correct the question later.
              </li>
            </ul>
          </details>
        </section>

        <section className="ep-card h-fit p-6">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <Library className="h-4 w-4 text-brand" /> Question bank
          </h2>
          {summary.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">No questions yet. Upload a file to get started.</p>
          ) : (
            <div className="mt-4 space-y-5">
              {summary.map((s) => (
                <div key={s.subject}>
                  <div className="flex items-center justify-between">
                    <p className="font-semibold">{s.subject}</p>
                    <span className="text-sm text-muted-foreground">
                      {s.total} questions{s.years.length ? ` · ${Math.min(...s.years)}–${Math.max(...s.years)}` : ""}
                    </span>
                  </div>
                  <ul className="mt-2 divide-y rounded-lg border text-sm">
                    {s.topics.map((t) => (
                      <li key={t.topic} className="flex items-center justify-between gap-2 px-3 py-2">
                        <span>{t.topic}</span>
                        <span className="flex items-center gap-2 text-muted-foreground">
                          {t.theory > 0 && <span>{t.theory} theory</span>}
                          {t.ours > 0 && <span>{t.ours} yours</span>}
                          {t.shared > 0 && <span>{t.shared} shared</span>}
                          {t.ours > 0 && (
                            <button
                              onClick={() => remove(s.subject, t.topic)}
                              className="rounded p-1 hover:bg-destructive/10 hover:text-destructive"
                              aria-label={`Delete ${t.topic} questions`}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
              <p className="text-xs text-muted-foreground">
                “Shared” questions come with EduPulse and can’t be deleted here. You can delete your school’s own uploads.
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
