"use client";
import { errorMessage } from "@/lib/errors";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { getMyClasses } from "@/services/teacher-dashboard.service";
import {
  createQuiz,
  createQuestion,
  publishQuiz,
  getMyQuizzes,
} from "@/services/quiz.service";
import { getSubjectTopics, type Topic } from "@/services/topics.service";
import { PageLoader } from "@/components/ui/page-loader";
import { useApp } from "@/components/providers/app-providers";
import { QuestionGenerator, type GeneratedQuestions } from "@/components/teacher/question-generator";

interface ClassGroup {
  id: string;
  level: string;
  subjects: { id: string; name: string }[];
}

interface LocalQuestion {
  localId: string;
  remoteId: string | null;
  kind: "OBJECTIVE" | "THEORY";
  /** Theory only: model answer or marking scheme for the teacher. */
  markingGuide: string;
  /** Set when the question came from the past-question bank. */
  pastQuestionId: string | null;
  question: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  correctAnswer: number;
  topicId: string;
  marks: number;
}

interface SavedQuizSummary {
  id: string;
  title: string;
  className: string;
  subjectName: string;
  type: "PRACTICE" | "TEST";
  durationMinutes: number | null;
  totalMarks: number;
  questionsCount: number;
  isPublished: boolean;
}

const QUIZ_TYPES: { value: "PRACTICE" | "TEST"; label: string }[] = [
  { value: "PRACTICE", label: "Practice" },
  { value: "TEST", label: "Test" },
];

const ANSWER_OPTIONS: { value: number; label: string }[] = [
  { value: 1, label: "A" },
  { value: 2, label: "B" },
  { value: 3, label: "C" },
  { value: 4, label: "D" },
];

function makeEmptyQuestion(localId: string, kind: "OBJECTIVE" | "THEORY" = "OBJECTIVE"): LocalQuestion {
  return {
    localId,
    remoteId: null,
    kind,
    markingGuide: "",
    pastQuestionId: null,
    question: "",
    optionA: "",
    optionB: "",
    optionC: "",
    optionD: "",
    correctAnswer: 1,
    topicId: "",
    marks: kind === "THEORY" ? 5 : 1,
  };
}

export default function NewQuizPage() {
  const { notify } = useApp();
  const nextLocalId = useRef(1);

  const [classes, setClasses] =
    useState<ClassGroup[]>([]);

  const [loadingClasses, setLoadingClasses] =
    useState(true);

  const [loadError, setLoadError] =
    useState("");

  // Quiz detail fields
  const [classId, setClassId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [type, setType] = useState<"PRACTICE" | "TEST">("PRACTICE");
  const [durationMinutes, setDurationMinutes] = useState("");
  const [countsForLeaderboard, setCountsForLeaderboard] = useState(true);

  const [questions, setQuestions] =
    useState<LocalQuestion[]>([]);

  const [topicsFor, setTopicsFor] = useState<{ subjectId: string; topics: Topic[] } | null>(null);
  const topics = topicsFor && topicsFor.subjectId === subjectId ? topicsFor.topics : [];
  const [showPicker, setShowPicker] = useState(false);
  const loadingTopics = subjectId !== "" && topicsFor?.subjectId !== subjectId;

  const [quizId, setQuizId] = useState<string | null>(null);

  const [view, setView] = useState<"build" | "review">("build");

  const [savedQuiz, setSavedQuiz] =
    useState<SavedQuizSummary | null>(null);

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [saveSuccess, setSaveSuccess] = useState("");

  const [publishing, setPublishing] = useState(false);
  const [publishError, setPublishError] = useState("");

  useEffect(() => {
    async function load() {
      try {
        const data = await getMyClasses();
        setClasses(data.classes);
      } catch (err) {
        setLoadError(
          errorMessage(err, "Failed to load your assigned classes."),
        );
      } finally {
        setLoadingClasses(false);
      }
    }

    load();
  }, []);

  // Refresh the available Topic list whenever the subject changes.
  useEffect(() => {
    if (!subjectId) return;
    let cancelled = false;

    getSubjectTopics(subjectId)
      .then((data: Topic[]) => {
        if (!cancelled) setTopicsFor({ subjectId, topics: data });
      })
      .catch(() => {
        if (!cancelled) setTopicsFor({ subjectId, topics: [] });
      });

    return () => {
      cancelled = true;
    };
  }, [subjectId]);

  // Never let a Topic from the previous subject stay silently selected on a
  // not-yet-saved question.
  function changeSubject(nextSubjectId: string) {
    setSubjectId(nextSubjectId);
    setQuestions((prev) =>
      prev.map((q) => (q.remoteId === null ? { ...q, topicId: "" } : q)),
    );
  }

  const selectedClass =
    classes.find((c) => c.id === classId) ?? null;

  const detailsLocked = quizId !== null;

  function handleClassChange(nextClassId: string) {
    setClassId(nextClassId);

    const nextClass = classes.find((c) => c.id === nextClassId);

    changeSubject(
      nextClass && nextClass.subjects.length > 0
        ? nextClass.subjects[0].id
        : "",
    );
  }

  function handleAddQuestion(kind: "OBJECTIVE" | "THEORY" = "OBJECTIVE") {
    const localId = `q-${nextLocalId.current++}`;
    setQuestions((prev) => [...prev, makeEmptyQuestion(localId, kind)]);
  }

  function handleAddPastQuestions({ questions: drawn, objectiveMarks, theoryMarks }: GeneratedQuestions) {
    const fresh = drawn.map((q) => {
      const match = topics.find(
        (t) => t.isActive && t.name.trim().toLowerCase() === q.topic.trim().toLowerCase(),
      );
      const theory = q.kind === "THEORY";
      return {
        ...makeEmptyQuestion(`q-${nextLocalId.current++}`, q.kind),
        pastQuestionId: q.id,
        question: q.question,
        optionA: q.optionA,
        optionB: q.optionB,
        optionC: q.optionC,
        optionD: q.optionD,
        correctAnswer: theory ? 1 : q.correctAnswer,
        markingGuide: theory ? q.explanation ?? "" : "",
        marks: theory ? theoryMarks : objectiveMarks,
        topicId: match?.id ?? "",
      };
    });
    setQuestions((prev) => [...prev, ...fresh]);
    setShowPicker(false);
    const objective = fresh.filter((q) => q.kind === "OBJECTIVE").length;
    const theory = fresh.length - objective;
    const parts = [objective && `${objective} objective`, theory && `${theory} theory`].filter(Boolean).join(" and ");
    const unmatched = fresh.filter((q) => !q.topicId).length;
    notify(
      unmatched
        ? `Added ${parts} questions. Choose a topic for the ${unmatched} without one.`
        : `Added ${parts} questions in random order.`,
    );
  }

  function handleRemoveQuestion(localId: string) {
    setQuestions((prev) =>
      prev.filter((q) => q.localId !== localId),
    );
  }

  function updateQuestion(
    localId: string,
    patch: Partial<LocalQuestion>,
  ) {
    setQuestions((prev) =>
      prev.map((q) =>
        q.localId === localId ? { ...q, ...patch } : q,
      ),
    );
  }

  const totalMarks = questions.reduce(
    (sum, q) => sum + (Number.isFinite(q.marks) ? q.marks : 0),
    0,
  );

  function validateDetails(): string {
    if (!title.trim()) {
      return "Please enter a quiz title.";
    }

    if (!classId) {
      return "Please select a class.";
    }

    if (!subjectId) {
      return "Please select a subject.";
    }

    return "";
  }

  function validatePendingQuestions(): string {
    const pending = questions.filter((q) => q.remoteId === null);

    for (const q of pending) {
      if (q.kind === "THEORY") {
        if (!q.question.trim()) {
          return "Please write every theory question before saving.";
        }
      } else if (
        !q.question.trim() ||
        !q.optionA.trim() ||
        !q.optionB.trim() ||
        !q.optionC.trim() ||
        !q.optionD.trim()
      ) {
        return "Please fill in every question and all four options before saving.";
      }

      if (!Number.isInteger(q.marks) || q.marks < 1) {
        return "Marks must be a positive whole number for every question.";
      }

      if (!q.topicId) {
        return "Please select a topic for every question before saving.";
      }
    }

    return "";
  }

  async function persistDraft(): Promise<boolean> {
    const detailsError = validateDetails();

    if (detailsError) {
      setSaveError(detailsError);
      return false;
    }

    const questionsError = validatePendingQuestions();

    if (questionsError) {
      setSaveError(questionsError);
      return false;
    }

    setSaving(true);
    setSaveError("");
    setSaveSuccess("");

    try {
      let activeQuizId = quizId;

      if (!activeQuizId) {
        const created = await createQuiz({
          title: title.trim(),
          description: description.trim() || undefined,
          type,
          durationMinutes: durationMinutes
            ? Number(durationMinutes)
            : undefined,
          countsForLeaderboard,
          classId,
          subjectId,
        });

        activeQuizId = created.id;
        setQuizId(created.id);
      }

      if (!activeQuizId) {
        throw new Error("Failed to create quiz");
      }

      for (const q of questions) {
        if (q.remoteId !== null) {
          continue;
        }

        const created = await createQuestion(
          activeQuizId,
          q.kind === "THEORY"
            ? {
                kind: "THEORY",
                question: q.question.trim(),
                topicId: q.topicId,
                markingGuide: q.markingGuide.trim() || undefined,
                marks: q.marks,
              }
            : {
                question: q.question.trim(),
                topicId: q.topicId,
                optionA: q.optionA.trim(),
                optionB: q.optionB.trim(),
                optionC: q.optionC.trim(),
                optionD: q.optionD.trim(),
                correctAnswer: q.correctAnswer,
                marks: q.marks,
              },
        );

        setQuestions((prev) =>
          prev.map((item) =>
            item.localId === q.localId
              ? { ...item, remoteId: created.id }
              : item,
          ),
        );
      }

      const allQuizzes = await getMyQuizzes();
      const fresh = allQuizzes.find(
        (quiz: { id: string }) => quiz.id === activeQuizId,
      );

      if (fresh) {
        setSavedQuiz({
          id: fresh.id,
          title: fresh.title,
          className: fresh.class.level,
          subjectName: fresh.subject.name,
          type: fresh.type,
          durationMinutes: fresh.durationMinutes,
          totalMarks: fresh.totalMarks,
          questionsCount: fresh.questions.length,
          isPublished: fresh.isPublished,
        });
      }

      setSaveSuccess("Draft saved.");
      return true;
    } catch (err) {
      setSaveError(
        errorMessage(err, "Failed to save this quiz. Please try again."),
      );
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveDraft() {
    await persistDraft();
  }

  async function handleReviewQuiz() {
    const ok = await persistDraft();

    if (ok) {
      setView("review");
    }
  }

  async function handlePublish() {
    if (!quizId || !savedQuiz) {
      return;
    }

    if (savedQuiz.questionsCount === 0) {
      setPublishError(
        "Add at least one question before publishing.",
      );
      return;
    }

    setPublishing(true);
    setPublishError("");

    try {
      await publishQuiz(quizId);

      setSavedQuiz({
        ...savedQuiz,
        isPublished: true,
      });
      notify("Quiz published. Students can take it now.");
    } catch (err) {
      setPublishError(
        errorMessage(err, "Failed to publish this quiz. Please try again."),
      );
    } finally {
      setPublishing(false);
    }
  }

  if (loadingClasses) {
    return (
      <PageLoader label="Loading your classes…" />
    );
  }

  if (loadError) {
    return (
      <p className="text-destructive">
        {loadError}
      </p>
    );
  }

  if (classes.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        You have no assigned classes yet. Contact your
        school administrator.
      </p>
    );
  }

  if (view === "review") {
    return (
      <div>
        <div className="flex items-center justify-between">
          <h1 className="text-3xl font-bold">
            Review Quiz
          </h1>

          <Link href="/teacher/quizzes" className="ep-back">
          <ArrowLeft className="h-4 w-4" /> Back to quizzes
        </Link>
        </div>

        {savedQuiz && (
          <div className="mt-6 ep-card p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold">
                Quiz Summary
              </h2>

              <span
                className={`rounded-full px-3 py-1 text-xs font-medium ${
                  savedQuiz.isPublished
                    ? "bg-brand-soft text-brand-strong"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                {savedQuiz.isPublished ? "Published" : "Draft"}
              </span>
            </div>

            <dl className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <dt className="text-sm text-muted-foreground">Title</dt>
                <dd className="font-medium">{savedQuiz.title}</dd>
              </div>

              <div>
                <dt className="text-sm text-muted-foreground">Class</dt>
                <dd className="font-medium">{savedQuiz.className}</dd>
              </div>

              <div>
                <dt className="text-sm text-muted-foreground">Subject</dt>
                <dd className="font-medium">{savedQuiz.subjectName}</dd>
              </div>

              <div>
                <dt className="text-sm text-muted-foreground">Type</dt>
                <dd className="font-medium">
                  {savedQuiz.type === "PRACTICE" ? "Practice" : "Test"}
                </dd>
              </div>

              <div>
                <dt className="text-sm text-muted-foreground">Duration</dt>
                <dd className="font-medium">
                  {savedQuiz.durationMinutes
                    ? `${savedQuiz.durationMinutes} min`
                    : "Untimed"}
                </dd>
              </div>

              <div>
                <dt className="text-sm text-muted-foreground">
                  Number of Questions
                </dt>
                <dd className="font-medium">
                  {savedQuiz.questionsCount}
                </dd>
              </div>

              <div>
                <dt className="text-sm text-muted-foreground">Total Marks</dt>
                <dd className="font-medium">{savedQuiz.totalMarks}</dd>
              </div>
            </dl>

            <div className="mt-6 border-t pt-6">
              <h3 className="text-sm font-semibold">
                Questions
              </h3>

              <div className="mt-3 space-y-4">
                {questions.map((q, index) => (
                  <div
                    key={q.localId}
                    className="rounded-md border p-4"
                  >
                    <div className="flex items-center justify-between">
                      <p className="font-medium">
                        Question {index + 1}
                      </p>

                      <p className="text-sm text-muted-foreground">
                        {q.marks} mark{q.marks === 1 ? "" : "s"}
                      </p>
                    </div>

                    <p className="mt-2 whitespace-pre-line text-sm">{q.question}</p>

                    {q.kind === "THEORY" ? (
                      <p className="mt-2 text-sm text-muted-foreground">
                        Theory · written answer
                        {q.markingGuide ? ` · Marking guide: ${q.markingGuide}` : ""}
                      </p>
                    ) : (
                    <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
                      {(
                        [
                          ["A", q.optionA],
                          ["B", q.optionB],
                          ["C", q.optionC],
                          ["D", q.optionD],
                        ] as [string, string][]
                      ).map(([letter, text]) => (
                        <li
                          key={letter}
                          className={
                            q.correctAnswer ===
                            ANSWER_OPTIONS.find(
                              (a) => a.label === letter,
                            )?.value
                              ? "font-medium text-brand-strong"
                              : ""
                          }
                        >
                          {letter}. {text}
                        </li>
                      ))}
                    </ul>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {publishError && (
              <p className="mt-4 text-sm text-destructive">
                {publishError}
              </p>
            )}

            {savedQuiz.isPublished ? (
              <p className="mt-6 text-sm font-medium text-brand-strong">
                This quiz is published and visible to students.
              </p>
            ) : (
              <div className="mt-6 flex gap-3">
                <button
                  onClick={() => setView("build")}
                  className="ep-back">
                  <ArrowLeft className="h-4 w-4" /> Back to edit
                </button>

                <button
                  onClick={handlePublish}
                  disabled={publishing}
                  className="ep-btn rounded-lg px-5 py-2 font-medium text-sm disabled:opacity-50"
                >
                  {publishing ? "Publishing..." : "Publish Quiz"}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">
            Create Quiz
          </h1>

          <p className="mt-1 text-muted-foreground">
            Build a multiple-choice quiz for one of your classes.
          </p>
        </div>

        <Link href="/teacher/quizzes" className="ep-back">
          <ArrowLeft className="h-4 w-4" /> Back to quizzes
        </Link>
      </div>

      {savedQuiz?.isPublished && (
        <p className="mt-4 text-sm font-medium text-brand-strong">
          This quiz has been published. No further changes can be made.
        </p>
      )}

      {/* Quiz details */}
      <div className="mt-6 ep-card p-6">
        <h2 className="text-lg font-semibold">
          Quiz Details
        </h2>

        {detailsLocked && (
          <p className="mt-1 text-xs text-muted-foreground">
            Quiz details are locked once the draft has been saved.
          </p>
        )}

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-medium">
              Class
            </label>

            <select
              value={classId}
              onChange={(e) => handleClassChange(e.target.value)}
              disabled={detailsLocked}
              className="w-full rounded-md border p-2 disabled:bg-muted disabled:opacity-70"
            >
              <option value="">Select a class</option>

              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.level}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">
              Subject
            </label>

            <select
              value={subjectId}
              onChange={(e) => changeSubject(e.target.value)}
              disabled={detailsLocked || !selectedClass}
              className="w-full rounded-md border p-2 disabled:bg-muted disabled:opacity-70"
            >
              <option value="">Select a subject</option>

              {selectedClass?.subjects.map((subject) => (
                <option key={subject.id} value={subject.id}>
                  {subject.name}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block text-sm font-medium">
              Title
            </label>

            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              disabled={detailsLocked}
              placeholder="e.g. Fractions Practice Quiz"
              className="w-full rounded-md border p-2 disabled:bg-muted disabled:opacity-70"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block text-sm font-medium">
              Description (optional)
            </label>

            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={detailsLocked}
              rows={2}
              className="w-full rounded-md border p-2 disabled:bg-muted disabled:opacity-70"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">
              Type
            </label>

            <select
              value={type}
              onChange={(e) =>
                setType(e.target.value as "PRACTICE" | "TEST")
              }
              disabled={detailsLocked}
              className="w-full rounded-md border p-2 disabled:bg-muted disabled:opacity-70"
            >
              {QUIZ_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">
              Duration in minutes (optional)
            </label>

            <input
              type="number"
              min={1}
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(e.target.value)}
              disabled={detailsLocked}
              placeholder="e.g. 20"
              className="w-full rounded-md border p-2 disabled:bg-muted disabled:opacity-70"
            />
          </div>

          <label className="flex items-start gap-3 rounded-lg border bg-muted/30 p-3 text-sm sm:col-span-2">
            <input
              type="checkbox"
              checked={countsForLeaderboard}
              onChange={(e) => setCountsForLeaderboard(e.target.checked)}
              disabled={detailsLocked}
              className="mt-0.5 h-4 w-4 accent-[var(--primary)]"
            />
            <span>
              <span className="block font-medium">Count on the class leaderboard</span>
              <span className="block text-muted-foreground">
                Students&apos; scores on this quiz go into their leaderboard average. Untick for a warm-up or trial quiz.
              </span>
            </span>
          </label>
        </div>
      </div>

      {/* Questions */}
      <div className="mt-6 ep-card p-6">
        <h2 className="text-lg font-semibold">
          Questions
        </h2>

        {questions.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">
            No questions added yet.
          </p>
        ) : (
          <div className="mt-4 space-y-6">
            {questions.map((q, index) => {
              const locked = q.remoteId !== null;

              return (
                <div
                  key={q.localId}
                  className="rounded-md border p-4"
                >
                  <div className="flex items-center justify-between">
                    <p className="font-medium">
                      Question {index + 1}
                      {q.kind === "THEORY" && (
                        <span className="ml-2 rounded-full bg-brand-soft px-2 py-0.5 text-xs font-medium text-brand-strong">
                          Theory
                        </span>
                      )}
                      {locked && (
                        <span className="ml-2 text-xs font-normal text-muted-foreground">
                          (saved)
                        </span>
                      )}
                    </p>

                    <div className="flex items-center gap-3">
                      <div className="flex items-center gap-1 text-sm">
                        <span>Marks</span>

                        <input
                          type="number"
                          min={1}
                          value={q.marks}
                          disabled={locked}
                          onChange={(e) =>
                            updateQuestion(q.localId, {
                              marks: Number(e.target.value),
                            })
                          }
                          className="w-16 rounded-md border p-1 text-center disabled:bg-muted disabled:opacity-70"
                        />
                      </div>

                      {!locked && (
                        <button
                          onClick={() =>
                            handleRemoveQuestion(q.localId)
                          }
                          className="ep-btn-danger rounded-full px-3 py-1 text-xs font-medium"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="mt-3">
                    <textarea
                      value={q.question}
                      disabled={locked}
                      rows={q.kind === "THEORY" ? 4 : 2}
                      onChange={(e) =>
                        updateQuestion(q.localId, {
                          question: e.target.value,
                        })
                      }
                      placeholder={q.kind === "THEORY" ? "Theory question" : "Question text"}
                      className="w-full rounded-md border p-2 disabled:bg-muted disabled:opacity-70"
                    />
                  </div>

                  {q.kind === "THEORY" ? (
                    <div className="mt-3">
                      <label className="text-sm font-medium">Marking guide (only you see it until marked)</label>
                      <textarea
                        value={q.markingGuide}
                        disabled={locked}
                        rows={3}
                        onChange={(e) => updateQuestion(q.localId, { markingGuide: e.target.value })}
                        placeholder="Model answer or the points that earn marks"
                        className="mt-1 w-full rounded-md border p-2 text-sm disabled:bg-muted disabled:opacity-70"
                      />
                    </div>
                  ) : (
                  <>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium">A</span>
                      <input
                        type="text"
                        value={q.optionA}
                        disabled={locked}
                        onChange={(e) =>
                          updateQuestion(q.localId, {
                            optionA: e.target.value,
                          })
                        }
                        className="w-full rounded-md border p-2 disabled:bg-muted disabled:opacity-70"
                      />
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium">B</span>
                      <input
                        type="text"
                        value={q.optionB}
                        disabled={locked}
                        onChange={(e) =>
                          updateQuestion(q.localId, {
                            optionB: e.target.value,
                          })
                        }
                        className="w-full rounded-md border p-2 disabled:bg-muted disabled:opacity-70"
                      />
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium">C</span>
                      <input
                        type="text"
                        value={q.optionC}
                        disabled={locked}
                        onChange={(e) =>
                          updateQuestion(q.localId, {
                            optionC: e.target.value,
                          })
                        }
                        className="w-full rounded-md border p-2 disabled:bg-muted disabled:opacity-70"
                      />
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium">D</span>
                      <input
                        type="text"
                        value={q.optionD}
                        disabled={locked}
                        onChange={(e) =>
                          updateQuestion(q.localId, {
                            optionD: e.target.value,
                          })
                        }
                        className="w-full rounded-md border p-2 disabled:bg-muted disabled:opacity-70"
                      />
                    </div>
                  </div>

                  <div className="mt-3 flex items-center gap-2">
                    <label className="text-sm font-medium">
                      Correct Answer
                    </label>

                    <select
                      value={q.correctAnswer}
                      disabled={locked}
                      onChange={(e) =>
                        updateQuestion(q.localId, {
                          correctAnswer: Number(e.target.value),
                        })
                      }
                      className="rounded-md border p-2 disabled:bg-muted disabled:opacity-70"
                    >
                      {ANSWER_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  </>
                  )}

                  <div className="mt-3 flex items-center gap-2">
                    <label className="text-sm font-medium">
                      Topic
                    </label>

                    <select
                      value={q.topicId}
                      disabled={locked || !subjectId || loadingTopics}
                      onChange={(e) =>
                        updateQuestion(q.localId, {
                          topicId: e.target.value,
                        })
                      }
                      className="rounded-md border p-2 disabled:bg-muted disabled:opacity-70"
                    >
                      <option value="">
                        {!subjectId
                          ? "Select a subject first"
                          : loadingTopics
                            ? "Loading topics..."
                            : topics.length === 0
                              ? "No topics available"
                              : "Select a topic"}
                      </option>

                      {topics.map((topic) => (
                        <option key={topic.id} value={topic.id}>
                          {topic.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {!savedQuiz?.isPublished && (
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              onClick={() => handleAddQuestion("OBJECTIVE")}
              className="ep-btn-outline rounded-lg px-4 py-2 font-medium text-sm"
            >
              Write an objective question
            </button>
            <button
              onClick={() => handleAddQuestion("THEORY")}
              className="ep-btn-outline rounded-lg px-4 py-2 font-medium text-sm"
            >
              Write a theory question
            </button>
            <button
              onClick={() => setShowPicker(true)}
              disabled={!subjectId}
              title={subjectId ? undefined : "Choose a class and subject first"}
              className="rounded-md border border-brand/40 bg-brand-soft px-4 py-2 text-sm font-medium text-brand-strong hover:bg-brand-soft/70 disabled:opacity-50"
            >
              Add from past questions
            </button>
          </div>
        )}

        {showPicker && subjectId && (
          <QuestionGenerator
            subjectId={subjectId}
            excludeIds={questions.map((q) => q.pastQuestionId).filter((id): id is string => id !== null)}
            onAdd={handleAddPastQuestions}
            onClose={() => setShowPicker(false)}
          />
        )}

        <div className="mt-6 flex items-center justify-between border-t pt-4 text-sm text-muted-foreground">
          <span>Questions: {questions.length}</span>
          <span>Total Marks: {totalMarks}</span>
        </div>
      </div>

      {saveError && (
        <p className="mt-4 text-sm text-destructive">
          {saveError}
        </p>
      )}

      {saveSuccess && (
        <p className="mt-4 text-sm text-brand-strong">
          {saveSuccess}
        </p>
      )}

      {!savedQuiz?.isPublished && (
        <div className="mt-4 flex gap-3">
          <button
            onClick={handleSaveDraft}
            disabled={saving}
            className="ep-btn-outline rounded-lg px-4 py-2 font-medium text-sm disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save Draft"}
          </button>

          <button
            onClick={handleReviewQuiz}
            disabled={saving}
            className="ep-btn rounded-lg px-5 py-2 font-medium text-sm disabled:opacity-50"
          >
            Review Quiz
          </button>
        </div>
      )}
    </div>
  );
}
