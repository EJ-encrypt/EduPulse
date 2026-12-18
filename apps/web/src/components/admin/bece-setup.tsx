"use client";

import { useEffect, useState } from "react";
import { Check, Loader2 } from "lucide-react";

import {
  getBeceSubjectConfig,
  setBeceSubjectConfig,
  type BeceSubjectCategory,
  type BeceSubjectConfigEntry,
} from "@/services/bece-pulse.service";
import { useApp } from "@/components/providers/app-providers";
import { errorMessage } from "@/lib/errors";
import { cn } from "@/lib/utils";

type Choice = BeceSubjectCategory | "";

const OPTIONS: { value: Choice; label: string }[] = [
  { value: "CORE", label: "Core" },
  { value: "ELIGIBLE", label: "Elective" },
  { value: "", label: "Not counted" },
];

const CORE_NEEDED = 4;
const ELECTIVES_NEEDED = 2;

/**
 * Which of a class's subjects count towards the BECE mock aggregate: four
 * core subjects plus the best two electives. Lives on the class page next to
 * the subjects the class offers.
 */
export function BeceSetup({ classId, subjectsKey }: { classId: string; subjectsKey: string }) {
  const { notify } = useApp();
  const [entries, setEntries] = useState<BeceSubjectConfigEntry[] | null>(null);
  const [draft, setDraft] = useState<Record<string, Choice>>({});
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  // Reload whenever the class's offered subjects change.
  useEffect(() => {
    let cancelled = false;
    getBeceSubjectConfig(classId)
      .then((data: { subjects: BeceSubjectConfigEntry[] }) => {
        if (cancelled) return;
        setEntries(data.subjects);
        setDraft(Object.fromEntries(data.subjects.map((e) => [e.subjectId, e.category ?? ""])));
        setError("");
      })
      .catch((err) => !cancelled && setError(errorMessage(err, "Could not load the BECE setup.")));
    return () => {
      cancelled = true;
    };
  }, [classId, subjectsKey]);

  if (error) return <p className="mt-3 text-sm text-destructive">{error}</p>;
  if (!entries) return <p className="mt-3 text-sm text-muted-foreground">Loading…</p>;
  if (entries.length === 0) {
    return <p className="mt-2 text-sm text-muted-foreground">Add the class&apos;s subjects first, then choose which count for BECE.</p>;
  }

  const values = Object.values(draft);
  const core = values.filter((v) => v === "CORE").length;
  const electives = values.filter((v) => v === "ELIGIBLE").length;
  const ready = core === CORE_NEEDED && electives >= ELECTIVES_NEEDED;
  const changed = entries.some((e) => (e.category ?? "") !== draft[e.subjectId]);

  async function save() {
    setSaving(true);
    try {
      const subjects = Object.entries(draft)
        .filter(([, category]) => category !== "")
        .map(([subjectId, category]) => ({ subjectId, category: category as BeceSubjectCategory }));
      const updated: { subjects: BeceSubjectConfigEntry[] } = await setBeceSubjectConfig(classId, subjects);
      setEntries(updated.subjects);
      notify("BECE setup saved.");
    } catch (err) {
      notify(errorMessage(err, "Could not save the BECE setup."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mt-3">
      <ul className="divide-y rounded-lg border">
        {entries.map((e) => (
          <li key={e.subjectId} className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5">
            <span className="text-sm font-medium">{e.subjectName}</span>
            <div role="radiogroup" aria-label={`${e.subjectName} in BECE`} className="inline-flex rounded-full border bg-muted/40 p-0.5">
              {OPTIONS.map((o) => {
                const on = draft[e.subjectId] === o.value;
                return (
                  <button
                    key={o.label}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => setDraft((d) => ({ ...d, [e.subjectId]: o.value }))}
                    className={cn(
                      "rounded-full px-3 py-1 text-xs font-medium transition-colors",
                      on ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {o.label}
                  </button>
                );
              })}
            </div>
          </li>
        ))}
      </ul>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <p className={cn("flex items-center gap-1.5 text-sm", ready ? "text-brand-strong" : "text-muted-foreground")}>
          {ready && <Check className="h-4 w-4" />}
          {core} of {CORE_NEEDED} core · {electives} elective{electives === 1 ? "" : "s"} (at least {ELECTIVES_NEEDED})
          {!ready && " · needed before this class can take a mock"}
        </p>
        <button
          onClick={save}
          disabled={!changed || saving}
          className="ep-btn inline-flex items-center gap-2 rounded-lg px-4 py-1.5 text-sm font-medium disabled:opacity-50"
        >
          {saving && <Loader2 className="h-4 w-4 animate-spin" />}
          Save BECE setup
        </button>
      </div>
    </div>
  );
}
