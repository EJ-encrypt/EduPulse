"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BarChart3,
  Eye,
  EyeOff,
  GraduationCap,
  IdCard,
  Loader2,
  Lock,
  Mail,
  School,
  Sparkles,
  Target,
  UserRound,
} from "lucide-react";

import { login } from "@/services/auth.service";
import { getSchools } from "@/services/schools.service";
import { saveToken } from "@/lib/auth";
import { Logo } from "@/components/brand/logo";
import { cn } from "@/lib/utils";

type LoginMode = "staff" | "student";

interface School {
  id: string;
  name: string;
}

const ROLE_DASHBOARDS: Record<string, string> = {
  SUPER_ADMIN: "/dashboard",
  SCHOOL_ADMIN: "/dashboard",
  TEACHER: "/teacher",
  STUDENT: "/student",
  PARENT: "/dashboard/parent",
};

// Lab computers are shared by one school, so remember the last school picked.
const LAST_SCHOOL_KEY = "edupulse:lastSchoolId";

// After this long, tell the user the server may be starting up.
const SLOW_LOGIN_MS = 4000;

const HIGHLIGHTS = [
  {
    icon: BarChart3,
    title: "See progress as it happens",
    text: "Quiz scores, topic strengths and weak areas update the moment work is submitted.",
  },
  {
    icon: Target,
    title: "BECE readiness for every student",
    text: "Mock results and predicted grades show who is on track and who needs support.",
  },
  {
    icon: Sparkles,
    title: "Practice that sticks",
    text: "Past BECE questions with instant feedback and explanations, topic by topic.",
  },
];

export default function LoginPage() {
  const router = useRouter();

  const [mounted, setMounted] = useState(false);
  const [mode, setMode] = useState<LoginMode>("staff");
  const [email, setEmail] = useState("");
  const [studentId, setStudentId] = useState("");
  const [schoolId, setSchoolId] = useState("");
  const [schools, setSchools] = useState<School[]>([]);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [errorKey, setErrorKey] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [slow, setSlow] = useState(false);
  const slowTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setMounted(true);
    const remembered = window.localStorage.getItem(LAST_SCHOOL_KEY);
    if (remembered) setSchoolId(remembered);
    return () => {
      if (slowTimer.current) clearTimeout(slowTimer.current);
    };
  }, []);

  useEffect(() => {
    async function loadSchools() {
      try {
        const data: School[] = await getSchools();
        setSchools(data);
        // Forget a remembered school that no longer exists.
        setSchoolId((current) => (current && !data.some((s) => s.id === current) ? "" : current));
      } catch (err) {
        console.error("Failed to load schools:", err);
      }
    }
    loadSchools();
  }, []);

  function showError(message: string) {
    setError(message);
    setErrorKey((k) => k + 1); // re-run the shake animation
  }

  function switchMode(next: LoginMode) {
    setMode(next);
    setError("");
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (mode === "student") {
      if (!schoolId) return showError("Please select your school.");
      if (!studentId.trim()) return showError("Please enter your Student ID.");
    } else if (!email.trim()) {
      return showError("Please enter your email address.");
    }
    if (!password) return showError("Please enter your password.");

    const payload =
      mode === "student"
        ? { identifier: studentId.trim(), password, schoolId }
        : { identifier: email.trim(), password };

    setSubmitting(true);
    setSlow(false);
    slowTimer.current = setTimeout(() => setSlow(true), SLOW_LOGIN_MS);

    try {
      const response = await login(payload);
      saveToken(response.accessToken);
      if (mode === "student") window.localStorage.setItem(LAST_SCHOOL_KEY, schoolId);
      router.push(ROLE_DASHBOARDS[response.user.role] ?? "/dashboard");
    } catch (err: any) {
      const status = err?.response?.status;
      showError(
        status === 429
          ? "Too many attempts. Please wait a few minutes and try again."
          : !err?.response
            ? "Can't reach EduPulse. Check the connection and try again."
            : mode === "student"
              ? "That Student ID and password don't match. Check them and try again."
              : "That email and password don't match. Check them and try again.",
      );
      setSubmitting(false);
    } finally {
      if (slowTimer.current) clearTimeout(slowTimer.current);
      setSlow(false);
    }
  }

  if (!mounted) return null;

  return (
    <main className="grid min-h-screen bg-background lg:grid-cols-[1.05fr_1fr]">
      {/* ── Brand panel ─────────────────────────────────────────────── */}
      <section className="relative hidden overflow-hidden bg-ink text-ink-foreground lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div
          aria-hidden
          className="pointer-events-none absolute -left-32 -top-32 h-[28rem] w-[28rem] rounded-full opacity-40 blur-3xl"
          style={{ background: "radial-gradient(circle, var(--brand) 0%, transparent 65%)" }}
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -bottom-40 right-0 h-[26rem] w-[26rem] rounded-full opacity-25 blur-3xl"
          style={{ background: "radial-gradient(circle, var(--brand) 0%, transparent 65%)" }}
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              "linear-gradient(var(--ink-foreground) 1px, transparent 1px), linear-gradient(90deg, var(--ink-foreground) 1px, transparent 1px)",
            backgroundSize: "44px 44px",
          }}
        />

        <div className="relative ep-fade-up">
          <Logo tone="dark" animated />
        </div>

        <div className="relative">
          <h1 className="ep-fade-up max-w-md text-4xl font-semibold leading-tight tracking-tight [animation-delay:80ms]">
            Every student&apos;s progress, <span className="text-brand-sky">at a glance.</span>
          </h1>
          <p className="ep-fade-up mt-4 max-w-md text-base text-ink-foreground/70 [animation-delay:140ms]">
            EduPulse brings quizzes, practice and BECE mock results together, so teachers
            know exactly where each student stands.
          </p>

          <PulseLine />

          <ul className="mt-2 space-y-5">
            {HIGHLIGHTS.map((item, i) => (
              <li
                key={item.title}
                className="ep-fade-up flex gap-4"
                style={{ animationDelay: `${260 + i * 90}ms` }}
              >
                <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-sky/15 text-brand-sky ring-1 ring-brand-sky/30">
                  <item.icon className="h-5 w-5" />
                </span>
                <div>
                  <p className="font-medium">{item.title}</p>
                  <p className="mt-0.5 text-sm text-ink-foreground/60">{item.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs text-ink-foreground/45">
          Built for Ghanaian junior high schools.
        </p>
      </section>

      {/* ── Sign-in form ────────────────────────────────────────────── */}
      <section className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <Logo animated />
          </div>

          <div className="ep-fade-up">
            <h2 className="text-3xl font-semibold tracking-tight">Welcome back</h2>
            <p className="mt-2 text-muted-foreground">
              Sign in to continue to your {mode === "student" ? "student" : "school"} dashboard.
            </p>
          </div>

          <form onSubmit={handleLogin} noValidate className="ep-fade-up mt-8 space-y-5 [animation-delay:80ms]">
            {/* Segmented control with a sliding highlight */}
            <div role="tablist" aria-label="Who is signing in" className="relative grid grid-cols-2 rounded-xl bg-muted p-1">
              <span
                aria-hidden
                className={cn(
                  "absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-lg bg-card shadow-sm ring-1 ring-border transition-transform duration-300 ease-[cubic-bezier(0.3,0.7,0.2,1)]",
                  mode === "student" && "translate-x-full",
                )}
              />
              {(
                [
                  { id: "staff", label: "Staff / Admin", icon: UserRound },
                  { id: "student", label: "Student", icon: GraduationCap },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={mode === tab.id}
                  onClick={() => switchMode(tab.id)}
                  className={cn(
                    "relative z-10 flex items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-medium transition-colors",
                    mode === tab.id ? "text-foreground" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <tab.icon className={cn("h-4 w-4", mode === tab.id && "text-brand")} />
                  {tab.label}
                </button>
              ))}
            </div>

            {mode === "staff" ? (
              <Field key="email" label="Email" icon={Mail}>
                <input
                  type="email"
                  autoComplete="username"
                  className="w-full rounded-lg border bg-card py-2.5 pl-10 pr-3"
                  placeholder="you@school.edu.gh"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoFocus
                />
              </Field>
            ) : (
              <div key="student" className="space-y-5 ep-fade-up">
                <Field label="School" icon={School}>
                  <select
                    className="w-full appearance-none rounded-lg border bg-card py-2.5 pl-10 pr-3"
                    value={schoolId}
                    onChange={(e) => setSchoolId(e.target.value)}
                  >
                    <option value="">Select your school</option>
                    {schools.map((school) => (
                      <option key={school.id} value={school.id}>
                        {school.name}
                      </option>
                    ))}
                  </select>
                </Field>

                <Field label="Student ID" icon={IdCard}>
                  <input
                    autoComplete="username"
                    className="w-full rounded-lg border bg-card py-2.5 pl-10 pr-3"
                    placeholder="e.g. STU-001"
                    value={studentId}
                    onChange={(e) => setStudentId(e.target.value.toUpperCase())}
                  />
                </Field>
              </div>
            )}

            <Field label="Password" icon={Lock}>
              <input
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                inputMode={mode === "student" ? "numeric" : undefined}
                className="w-full rounded-lg border bg-card py-2.5 pl-10 pr-11"
                placeholder={mode === "student" ? "Your 5-digit password" : "Your password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </Field>

            {error && (
              <p
                key={errorKey}
                role="alert"
                className="rounded-lg border border-destructive/20 bg-destructive/5 px-3 py-2.5 text-sm text-destructive"
                style={{ animation: "ep-shake 0.45s both" }}
              >
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="ep-btn group flex w-full items-center justify-center gap-2 rounded-lg py-3 font-medium disabled:opacity-80"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Signing in…
                </>
              ) : (
                <>
                  Sign in
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </>
              )}
            </button>

            {slow && (
              <p className="ep-fade-up text-center text-sm text-muted-foreground">
                The server is waking up. This can take up to a minute the first time.
              </p>
            )}
          </form>

          <p className="mt-10 text-center text-xs text-muted-foreground">
            {mode === "student"
              ? "Forgot your password? Ask your class teacher or school admin."
              : "Trouble signing in? Contact your school administrator."}
          </p>
        </div>
      </section>
    </main>
  );
}

function Field({
  label,
  icon: Icon,
  children,
}: {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium">{label}</span>
      <span className="group relative block">
        <Icon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground transition-colors group-focus-within:text-brand" />
        {children}
      </span>
    </label>
  );
}

/** A heartbeat line that draws itself, then a soft glow travels along it. */
function PulseLine() {
  const d = "M0 40 H120 L140 40 L155 12 L175 68 L195 22 L210 48 L222 40 H420";
  return (
    <svg viewBox="0 0 420 80" className="my-8 h-16 w-full max-w-md" aria-hidden>
      <path d={d} fill="none" stroke="var(--brand)" strokeOpacity="0.18" strokeWidth="2" />
      <path
        d={d}
        fill="none"
        stroke="var(--brand)"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray="520"
        style={{ ["--ep-dash" as string]: 520, animation: "ep-pulse-line 2s 0.3s cubic-bezier(0.6,0,0.2,1) both" }}
      />
      <circle r="4" fill="var(--brand)">
        <animateMotion dur="3.2s" begin="2.3s" repeatCount="indefinite" path={d} />
      </circle>
    </svg>
  );
}
