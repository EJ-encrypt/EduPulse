"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BookOpen, Mail, School, Settings } from "lucide-react";

import { getAccount, type Account } from "@/services/account.service";
import { PageLoader } from "@/components/ui/page-loader";
import { errorMessage } from "@/lib/errors";

export default function TeacherProfilePage() {
  const [account, setAccount] = useState<Account | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    getAccount()
      .then(setAccount)
      .catch((err) => setError(errorMessage(err, "Failed to load your profile.")));
  }, []);

  if (error) return <p className="text-destructive">{error}</p>;
  if (!account) return <PageLoader label="Loading your profile…" />;

  // Group subjects by class.
  const byClass = new Map<string, { level: string; subjects: string[] }>();
  for (const a of account.teachingAssignments) {
    const entry = byClass.get(a.class.id) ?? { level: a.class.level, subjects: [] };
    entry.subjects.push(a.subject.name);
    byClass.set(a.class.id, entry);
  }
  const initials = `${account.firstName[0] ?? ""}${account.lastName[0] ?? ""}`;

  return (
    <div className="mx-auto max-w-4xl">
      <div className="relative overflow-hidden rounded-2xl bg-ink p-6 text-ink-foreground sm:p-8">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full opacity-40 blur-3xl"
          style={{ background: "radial-gradient(circle, var(--brand), transparent 70%)" }}
        />
        <div className="relative flex items-center gap-4">
          <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary text-xl font-semibold text-primary-foreground">{initials}</span>
          <div>
            <h1 className="text-2xl font-semibold">
              {account.firstName} {account.lastName}
            </h1>
            <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-foreground/70">
              {account.email && (
                <span className="inline-flex items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5" /> {account.email}
                </span>
              )}
              {account.school && (
                <span className="inline-flex items-center gap-1.5">
                  <School className="h-3.5 w-3.5" /> {account.school.name}
                </span>
              )}
            </p>
          </div>
        </div>
      </div>

      <section className="ep-card mt-6 p-6">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <BookOpen className="h-4 w-4 text-brand" /> What you teach
        </h2>
        {byClass.size === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">You have no classes assigned yet. Ask your school administrator.</p>
        ) : (
          <div className="ep-stagger mt-4 grid gap-3 sm:grid-cols-2">
            {[...byClass.values()].map((c) => (
              <div key={c.level} className="rounded-xl border p-4">
                <p className="font-semibold">{c.level}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {c.subjects.map((s) => (
                    <span key={s} className="rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-medium text-brand-strong">
                      {s}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <Link href="/teacher/settings" className="ep-card ep-card-link mt-6 flex items-center gap-3 p-5 text-sm">
        <Settings className="h-4 w-4 text-brand" />
        Change your password, theme and notifications in Settings
      </Link>
    </div>
  );
}
