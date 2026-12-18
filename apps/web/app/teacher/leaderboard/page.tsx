"use client";

import { useEffect, useState } from "react";

import { getMyClasses } from "@/services/teacher-dashboard.service";
import { QuizLeaderboardView } from "@/components/shared/quiz-leaderboard";
import { PageLoader } from "@/components/ui/page-loader";
import { errorMessage } from "@/lib/errors";
import { cn } from "@/lib/utils";

interface TeacherClass {
  id: string;
  level: string;
}

/** The quiz leaderboard for each class the teacher teaches. */
export default function TeacherLeaderboardPage() {
  const [classes, setClasses] = useState<TeacherClass[] | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    getMyClasses()
      .then((data: { classes: TeacherClass[] }) =>
        setClasses([...data.classes].sort((a, b) => b.level.localeCompare(a.level))),
      )
      .catch((err) => setError(errorMessage(err, "Could not load your classes.")));
  }, []);

  if (error) return <p className="text-destructive">{error}</p>;
  if (!classes) return <PageLoader label="Loading your classes…" />;

  const classId = selected ?? classes[0]?.id;

  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="text-3xl font-bold tracking-tight">Leaderboard</h1>
      <p className="mt-1 text-muted-foreground">
        Students ranked by their average on quizzes that count for the leaderboard. You choose this when you create a quiz.
      </p>

      {classes.length === 0 ? (
        <p className="ep-card mt-6 p-6 text-sm text-muted-foreground">You are not assigned to any class yet.</p>
      ) : (
        <>
          {classes.length > 1 && (
            <div className="mt-6 flex flex-wrap gap-2" role="tablist" aria-label="Class">
              {classes.map((c) => (
                <button
                  key={c.id}
                  role="tab"
                  aria-selected={c.id === classId}
                  onClick={() => setSelected(c.id)}
                  className={cn(
                    "rounded-full border px-4 py-1.5 text-sm font-medium transition-colors",
                    c.id === classId ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-brand-soft/60",
                  )}
                >
                  {c.level}
                </button>
              ))}
            </div>
          )}
          <div className="mt-6">{classId && <QuizLeaderboardView classId={classId} />}</div>
        </>
      )}
    </div>
  );
}
