"use client";
import { errorMessage } from "@/lib/errors";

import { useEffect, useState } from "react";
import {
  Bell,
  BookOpen,
  Eye,
  EyeOff,
  KeyRound,
  Laptop,
  Lightbulb,
  Loader2,
  Moon,
  Palette,
  School,
  Sparkles,
  Sun,
  UserRound,
} from "lucide-react";

import { changePassword, getAccount, type Account, type Theme } from "@/services/account.service";
import { useApp } from "@/components/providers/app-providers";
import { PageLoader } from "@/components/ui/page-loader";
import { cn } from "@/lib/utils";

const ROLE_LABEL: Record<string, string> = {
  SCHOOL_ADMIN: "School administrator",
  SUPER_ADMIN: "Administrator",
  TEACHER: "Teacher",
  STUDENT: "Student",
  PARENT: "Parent",
};

export function SettingsView() {
  const { preferences, setPreferences } = useApp();
  const [account, setAccount] = useState<Account | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    getAccount()
      .then(setAccount)
      .catch((err) => setError(errorMessage(err, "Failed to load your account.")));
  }, []);

  if (error) return <p className="text-destructive">{error}</p>;
  if (!account) return <PageLoader label="Loading settings…" />;

  const isStudent = account.role === "STUDENT";
  const isAdmin = account.role === "SCHOOL_ADMIN" || account.role === "SUPER_ADMIN";

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
      <p className="mt-1 text-muted-foreground">
        Your settings are saved to your account, so they follow you to any computer you sign in on.
      </p>

      <div className="ep-stagger mt-6 space-y-6">
        {/* Appearance */}
        <Section icon={Palette} title="Appearance">
          <p className="text-sm font-medium">Theme</p>
          <div className="mt-3 grid grid-cols-3 gap-3">
            {(
              [
                { id: "light", label: "Light", icon: Sun },
                { id: "dark", label: "Dark", icon: Moon },
                { id: "system", label: "Match computer", icon: Laptop },
              ] as { id: Theme; label: string; icon: typeof Sun }[]
            ).map((option) => (
              <button
                key={option.id}
                onClick={() => setPreferences({ theme: option.id })}
                aria-pressed={preferences.theme === option.id}
                className={cn(
                  "group rounded-xl border p-3 text-left transition-all hover:border-primary/40",
                  preferences.theme === option.id && "border-primary ring-2 ring-primary/20",
                )}
              >
                <ThemePreview theme={option.id} />
                <span className="mt-2 flex items-center gap-1.5 text-sm font-medium">
                  <option.icon className="h-4 w-4 text-brand" />
                  {option.label}
                </span>
              </button>
            ))}
          </div>

          <Toggle
            icon={Sparkles}
            title="Reduce motion"
            text="Turn off page animations, moving charts and counting numbers."
            checked={preferences.reduceMotion}
            onChange={(v) => setPreferences({ reduceMotion: v })}
          />
        </Section>

        {/* Notifications */}
        <Section icon={Bell} title="Notifications">
          <Toggle
            icon={Bell}
            title="Pop-up confirmations"
            text="Show a short message in the corner after you save, publish or change something. Error messages always show."
            checked={preferences.notifications}
            onChange={(v) => setPreferences({ notifications: v })}
          />
          <Toggle
            icon={Lightbulb}
            title="Tips and keyboard hints"
            text={
              isStudent
                ? "Show hints like “press A, B, C or D to answer” during practice."
                : "Show helpful hints and keyboard shortcuts around the app."
            }
            checked={preferences.showTips}
            onChange={(v) => setPreferences({ showTips: v })}
          />
          <p className="mt-4 rounded-lg bg-muted/60 p-3 text-xs text-muted-foreground">
            Email and SMS notifications aren&apos;t available yet.
          </p>
        </Section>

        {/* Password: staff only. Student passwords are managed by the school admin. */}
        {!isStudent && (
          <Section icon={KeyRound} title="Password">
            <PasswordForm isStudent={false} />
          </Section>
        )}

        {/* Account */}
        <Section icon={UserRound} title="Your account">
          <dl className="grid gap-x-6 gap-y-4 text-sm sm:grid-cols-2">
            <Detail label="Name" value={`${account.firstName} ${account.lastName}`} />
            <Detail label="Role" value={ROLE_LABEL[account.role] ?? account.role} />
            {account.email && <Detail label="Email" value={account.email} />}
            {account.studentId && <Detail label="Student ID" value={account.studentId} />}
            {account.class && <Detail label="Class" value={account.class.level} />}
            {account.school && <Detail label="School" value={account.school.name} />}
            {account.lastLoginAt && (
              <Detail label="Signed in" value={new Date(account.lastLoginAt).toLocaleString()} />
            )}
          </dl>
          {!isAdmin && (
            <p className="mt-4 text-xs text-muted-foreground">
              To change your name{isStudent ? ", class, Student ID or password" : " or email"}, ask your school administrator.
            </p>
          )}
        </Section>

        {account.teachingAssignments.length > 0 && (
          <Section icon={BookOpen} title="What you teach">
            <div className="grid gap-3 sm:grid-cols-2">
              {teachingByClass(account.teachingAssignments).map((c) => (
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
            <p className="mt-4 text-xs text-muted-foreground">Your classes and subjects are set by your school administrator.</p>
          </Section>
        )}

        {isAdmin && account.school && (
          <Section icon={School} title="School">
            <dl className="grid gap-x-6 gap-y-4 text-sm sm:grid-cols-2">
              <Detail label="School name" value={account.school.name} />
              {account.school.email && <Detail label="School email" value={account.school.email} />}
              {account.school.address && <Detail label="Address" value={account.school.address} />}
            </dl>
          </Section>
        )}
      </div>
    </div>
  );
}

/** Group a teacher's assignments by class, classes sorted by level. */
function teachingByClass(assignments: Account["teachingAssignments"]) {
  const byClass = new Map<string, { level: string; subjects: string[] }>();
  for (const a of assignments) {
    const entry = byClass.get(a.class.id) ?? { level: a.class.level, subjects: [] };
    entry.subjects.push(a.subject.name);
    byClass.set(a.class.id, entry);
  }
  return [...byClass.values()].sort((a, b) => a.level.localeCompare(b.level));
}

function Section({
  icon: Icon,
  title,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="ep-card p-6">
      <h2 className="flex items-center gap-2 text-lg font-semibold">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-soft text-brand-strong">
          <Icon className="h-4 w-4" />
        </span>
        {title}
      </h2>
      <div className="mt-5">{children}</div>
    </section>
  );
}

function Toggle({
  icon: Icon,
  title,
  text,
  checked,
  onChange,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  text: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <div className="mt-5 flex items-start justify-between gap-4 border-t pt-5 first:mt-0 first:border-t-0 first:pt-0">
      <div className="flex gap-3">
        <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
        <div>
          <p className="text-sm font-medium">{title}</p>
          <p className="mt-0.5 text-sm text-muted-foreground">{text}</p>
        </div>
      </div>
      <button
        role="switch"
        aria-checked={checked}
        aria-label={title}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative h-6 w-11 shrink-0 rounded-full transition-colors",
          checked ? "bg-primary" : "bg-muted-foreground/30",
        )}
      >
        <span
          className={cn(
            "absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform duration-200",
            checked && "translate-x-5",
          )}
        />
      </button>
    </div>
  );
}

function ThemePreview({ theme }: { theme: Theme }) {
  const half = (dark: boolean) => (
    <div className={cn("flex h-full flex-1 gap-1 p-1.5", dark ? "bg-[#17202a]" : "bg-[#f4f8fc]")}>
      <div className={cn("w-3 rounded-sm", dark ? "bg-[#131b23]" : "bg-[#384959]")} />
      <div className="flex flex-1 flex-col gap-1">
        <div className="h-1.5 w-2/3 rounded-sm bg-[#6a89a7]" />
        <div className={cn("flex-1 rounded-sm", dark ? "bg-[#1f2a35]" : "bg-white ring-1 ring-black/5")} />
      </div>
    </div>
  );
  return (
    <div className="flex h-16 overflow-hidden rounded-lg ring-1 ring-border">
      {theme === "system" ? (
        <>
          {half(false)}
          {half(true)}
        </>
      ) : (
        half(theme === "dark")
      )}
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 font-medium">{value}</dd>
    </div>
  );
}

function PasswordForm({ isStudent }: { isStudent: boolean }) {
  const { notify } = useApp();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const rule = isStudent ? "exactly 5 digits" : "at least 8 characters";
  const valid = isStudent ? /^\d{5}$/.test(next) : next.length >= 8;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!valid) return setError(`Your new password must be ${rule}.`);
    if (next !== confirm) return setError("The new passwords don't match.");
    setSaving(true);
    try {
      await changePassword(current, next);
      setCurrent("");
      setNext("");
      setConfirm("");
      notify("Password changed. Use your new password next time you sign in.");
    } catch (err) {
      setError(errorMessage(err, "Couldn't change your password."));
    } finally {
      setSaving(false);
    }
  }

  const input = "w-full rounded-lg border bg-card px-3 py-2.5";
  const type = show ? "text" : "password";
  const numeric = isStudent ? { inputMode: "numeric" as const, maxLength: 5 } : {};

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <label className="block text-sm">
          <span className="mb-1.5 block font-medium">Current password</span>
          <input className={input} type={type} autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} {...numeric} />
        </label>
        <label className="block text-sm">
          <span className="mb-1.5 block font-medium">New password</span>
          <input className={input} type={type} autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} {...numeric} />
        </label>
        <label className="block text-sm">
          <span className="mb-1.5 block font-medium">Confirm new password</span>
          <input className={input} type={type} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} {...numeric} />
        </label>
      </div>
      <p className="text-xs text-muted-foreground">Your new password must be {rule}.</p>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={saving || !current || !next || !confirm}
          className="ep-btn inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium disabled:opacity-50"
        >
          {saving && <Loader2 className="h-4 w-4 animate-spin" />}
          Change password
        </button>
        <button
          type="button"
          onClick={() => setShow((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm text-muted-foreground hover:bg-muted"
        >
          {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          {show ? "Hide" : "Show"}
        </button>
      </div>
    </form>
  );
}
