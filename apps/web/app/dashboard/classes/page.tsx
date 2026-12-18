"use client";
import { errorMessage } from "@/lib/errors";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowRight, BookOpen, Loader2, Users } from "lucide-react";

import { createClass, getSchoolClasses } from "@/services/classes.service";
import { getSubjects } from "@/services/subjects.service";
import { assignSubjectToClass } from "@/services/class-subjects.service";
import { useApp } from "@/components/providers/app-providers";
import { PageLoader } from "@/components/ui/page-loader";
import { cn } from "@/lib/utils";

interface SchoolClass {
  id: string;
  level: string;
  studentCount: number;
  subjectCount: number;
  firstStudent: string | null;
}

interface Subject {
  id: string;
  name: string;
}

export default function ClassesPage() {
  const router = useRouter();
  const { notify } = useApp();
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [level, setLevel] = useState("");
  const [selectedSubjectIds, setSelectedSubjectIds] = useState<string[]>([]);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([getSchoolClasses(), getSubjects()])
      .then(([classData, subjectData]) => {
        setClasses(classData);
        setSubjects(subjectData);
      })
      .catch((err) => setLoadError(errorMessage(err, "Failed to load classes.")))
      .finally(() => setLoading(false));
  }, []);

  function toggleSubject(id: string) {
    setSelectedSubjectIds((prev) => (prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]));
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!level.trim()) {
      setError("Please enter a class name.");
      return;
    }
    setCreating(true);
    setError("");
    try {
      const created = await createClass({ level: level.trim() });
      const results = await Promise.allSettled(
        selectedSubjectIds.map((subjectId) => assignSubjectToClass({ classId: created.id, subjectId })),
      );
      const failed = results.filter((r) => r.status === "rejected").length;
      notify(
        failed
          ? `${created.level} created, but ${failed} subject${failed === 1 ? "" : "s"} could not be added.`
          : `${created.level} created. Now add its students.`,
      );
      // Straight into the new class, ready to add students.
      router.push(`/dashboard/classes/${created.id}?add=1`);
    } catch (err) {
      setError(errorMessage(err, "Failed to create class. Please try again."));
      setCreating(false);
    }
  }

  if (loading) {
    return (
      <div className="p-4 sm:p-6 lg:p-8">
        <PageLoader label="Loading classes…" />
      </div>
    );
  }

  const totalStudents = classes.reduce((n, c) => n + c.studentCount, 0);

  return (
    <main className="p-4 sm:p-6 lg:p-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Classes</h1>
          <p className="mt-1 text-muted-foreground">
            {classes.length
              ? `${classes.length} class${classes.length === 1 ? "" : "es"} · ${totalStudents} student${totalStudents === 1 ? "" : "s"} on roll. Open a class to see its register and add students.`
              : "Create a class, choose its subjects, then add its students."}
          </p>
        </div>
        {!showForm && (
          <button
            onClick={() => {
              setShowForm(true);
              setError("");
            }}
            className="ep-btn rounded-lg px-5 py-2.5 font-medium"
          >
            Create class
          </button>
        )}
      </div>

      {showForm && (
        <form onSubmit={handleCreate} className="ep-card ep-fade-up mt-6 p-6">
          <h2 className="text-xl font-semibold">Create a class</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Choose the subjects it offers. You&apos;ll add its students on the next screen.
          </p>

          <label className="mt-5 block max-w-sm">
            <span className="mb-1 block text-sm font-medium">Class name</span>
            <input
              type="text"
              value={level}
              onChange={(e) => setLevel(e.target.value)}
              placeholder="e.g. JHS 1A"
              className="w-full rounded-lg border bg-card px-3 py-2"
              autoFocus
            />
          </label>

          <fieldset className="mt-5">
            <legend className="mb-2 text-sm font-medium">Subjects offered</legend>
            {subjects.length === 0 ? (
              <p className="text-sm text-muted-foreground">No subjects are set up for this school yet.</p>
            ) : (
              <>
                <div className="flex flex-wrap gap-2">
                  {subjects.map((subject) => {
                    const on = selectedSubjectIds.includes(subject.id);
                    return (
                      <button
                        key={subject.id}
                        type="button"
                        onClick={() => toggleSubject(subject.id)}
                        aria-pressed={on}
                        className={cn(
                          "rounded-full border px-3.5 py-1.5 text-sm transition-colors",
                          on
                            ? "border-primary bg-primary text-primary-foreground"
                            : "bg-card hover:border-primary/50 hover:bg-brand-soft/60",
                        )}
                      >
                        {subject.name}
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setSelectedSubjectIds(
                      selectedSubjectIds.length === subjects.length ? [] : subjects.map((s) => s.id),
                    )
                  }
                  className="ep-btn-outline mt-3 rounded-full px-3.5 py-1 text-sm font-medium"
                >
                  {selectedSubjectIds.length === subjects.length ? "Clear all" : "Select all"}
                </button>
              </>
            )}
          </fieldset>

          {error && <p className="mt-4 text-sm text-destructive">{error}</p>}

          <div className="mt-6 flex gap-3">
            <button type="submit" disabled={creating} className="ep-btn inline-flex items-center gap-2 rounded-lg px-5 py-2 font-medium disabled:opacity-60">
              {creating && <Loader2 className="h-4 w-4 animate-spin" />}
              {creating ? "Creating…" : "Create class"}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setLevel("");
                setSelectedSubjectIds([]);
                setError("");
              }}
              className="ep-btn-outline rounded-lg px-5 py-2 font-medium"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {loadError ? (
        <p className="mt-8 text-destructive">{loadError}</p>
      ) : classes.length === 0 ? (
        <div className="ep-card mt-8 p-10 text-center text-muted-foreground">No classes have been created yet.</div>
      ) : (
        <div className="ep-stagger mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {classes.map((cls) => (
            <Link key={cls.id} href={`/dashboard/classes/${cls.id}`} className="ep-card group flex flex-col p-6">
              <div className="flex items-start justify-between gap-3">
                <h2 className="text-xl font-semibold">{cls.level}</h2>
                <ArrowRight className="h-5 w-5 text-muted-foreground transition-all group-hover:translate-x-1 group-hover:text-primary" />
              </div>

              <div className="mt-5 flex items-end gap-2">
                <span className="text-4xl font-bold leading-none text-primary">{cls.studentCount}</span>
                <span className="pb-0.5 text-sm text-muted-foreground">on roll</span>
              </div>

              <div className="mt-5 space-y-1.5 border-t pt-4 text-sm">
                <p className="flex items-center gap-2 text-muted-foreground">
                  <Users className="h-4 w-4 shrink-0" />
                  {cls.firstStudent ? (
                    <span className="truncate">
                      <span className="font-medium text-foreground">{cls.firstStudent}</span>
                      {cls.studentCount > 1 && ` and ${cls.studentCount - 1} more`}
                    </span>
                  ) : (
                    "No students yet"
                  )}
                </p>
                <p className="flex items-center gap-2 text-muted-foreground">
                  <BookOpen className="h-4 w-4 shrink-0" />
                  {cls.subjectCount} subject{cls.subjectCount === 1 ? "" : "s"}
                </p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}
