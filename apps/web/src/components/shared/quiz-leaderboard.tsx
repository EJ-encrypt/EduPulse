"use client";

import { useEffect, useState } from "react";
import { Medal, Trophy } from "lucide-react";

import { getClassLeaderboard, getMyLeaderboard, type QuizLeaderboard } from "@/services/leaderboard.service";
import { errorMessage } from "@/lib/errors";
import { cn } from "@/lib/utils";

// Gold, silver and bronze for the top three positions.
const MEDAL = ["text-amber-500", "text-slate-400", "text-amber-700"];

/**
 * The class quiz leaderboard: average score on quizzes the teachers marked
 * "counts for leaderboard". Without a classId it shows the signed-in
 * student's own class.
 */
export function QuizLeaderboardView({ classId }: { classId?: string }) {
  const [board, setBoard] = useState<{ key: string; data: QuizLeaderboard } | null>(null);
  const [error, setError] = useState<{ key: string; message: string } | null>(null);
  const key = classId ?? "me";

  useEffect(() => {
    let cancelled = false;
    (classId ? getClassLeaderboard(classId) : getMyLeaderboard())
      .then((data) => !cancelled && setBoard({ key, data }))
      .catch((err) => !cancelled && setError({ key, message: errorMessage(err, "Could not load the leaderboard.") }));
    return () => {
      cancelled = true;
    };
  }, [classId, key]);

  if (error?.key === key) return <p className="text-sm text-destructive">{error.message}</p>;
  if (board?.key !== key) return <p className="text-sm text-muted-foreground">Loading leaderboard…</p>;

  const { data } = board;
  const ranked = data.entries.filter((e) => e.position !== null);
  const notYet = data.entries.filter((e) => e.position === null);
  const you = data.entries.find((e) => e.isYou);

  if (data.quizzesCounted === 0 || ranked.length === 0) {
    return (
      <div className="ep-card flex flex-col items-center px-6 py-12 text-center">
        <Trophy className="h-10 w-10 text-muted-foreground/50" />
        <p className="mt-3 font-semibold">No quiz rankings yet</p>
        <p className="mt-1 max-w-md text-sm text-muted-foreground">
          {data.quizzesCounted === 0
            ? `The leaderboard starts once a teacher publishes a quiz for ${data.className} that counts for the leaderboard.`
            : "Rankings appear once students have taken a leaderboard quiz."}
        </p>
      </div>
    );
  }

  return (
    <section className="ep-card overflow-hidden">
      <div className="flex flex-wrap items-end justify-between gap-3 p-6 pb-4">
        <div>
          <h2 className="text-lg font-semibold">{data.className} quiz leaderboard</h2>
          <p className="text-sm text-muted-foreground">
            Average score on {data.quizzesCounted} leaderboard quiz{data.quizzesCounted === 1 ? "" : "zes"}.
            {you?.position && ` You are ${ordinal(you.position)} of ${ranked.length}.`}
          </p>
        </div>
      </div>

      <ol className="border-t">
        {ranked.map((e) => (
          <li
            key={`${e.position}-${e.name}-${e.studentCode}`}
            className={cn("ep-row grid grid-cols-[2.5rem_minmax(0,1fr)_auto] items-center gap-4 border-b px-6 py-3 last:border-b-0", e.isYou && "bg-brand/15")}
          >
            <span
              className={cn(
                "flex h-8 w-8 items-center justify-center rounded-full text-sm font-semibold",
                e.position! <= 3 ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
              )}
            >
              {e.position}
            </span>
            <span className="min-w-0">
              <span className={cn("flex items-center gap-2 truncate", e.isYou && "font-semibold")}>
                {e.position! <= 3 && <Medal className={cn("h-4 w-4 shrink-0", MEDAL[e.position! - 1])} />}
                {e.name}
                {e.isYou && <span className="rounded-full bg-primary px-2 py-0.5 text-[11px] font-medium text-primary-foreground">You</span>}
              </span>
              <span className="block text-xs text-muted-foreground">
                {e.quizzesTaken} of {data.quizzesCounted} quiz{data.quizzesCounted === 1 ? "" : "zes"} taken
              </span>
            </span>
            <span className="text-right">
              <span className="block text-lg font-bold tabular-nums">{e.averagePercent}%</span>
              <span className="block h-1.5 w-20 overflow-hidden rounded-full bg-muted">
                <span className="block h-full rounded-full bg-brand" style={{ width: `${Math.max(3, e.averagePercent ?? 0)}%` }} />
              </span>
            </span>
          </li>
        ))}
      </ol>

      {notYet.length > 0 && (
        <div className="border-t bg-muted/30 px-6 py-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Not on the board yet</p>
          <p className={cn("mt-1 text-sm text-muted-foreground", notYet.some((e) => e.isYou) && "text-foreground")}>
            {notYet.map((e) => (e.isYou ? `${e.name} (you)` : e.name)).join(", ")}
          </p>
        </div>
      )}
    </section>
  );
}

function ordinal(n: number) {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`;
}
