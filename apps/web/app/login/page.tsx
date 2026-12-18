"use client";
import { errorMessage, errorStatus } from "@/lib/errors";
import { useIsClient } from "@/lib/use-is-client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Eye,
  EyeOff,
  GraduationCap,
  IdCard,
  Loader2,
  Lock,
  Mail,
  School,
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
    icon: TrendIcon,
    title: "See progress as it happens",
    text: "Quiz scores, topic strengths and weak areas update the moment work is submitted.",
  },
  {
    icon: OpenBookIcon,
    title: "Practice that sticks",
    text: "Past BECE questions, marked when the student submits, with explanations to review topic by topic.",
  },
  {
    icon: BullseyeIcon,
    title: "BECE readiness for every student",
    text: "Mock results and projected aggregates show who is on track and who needs support.",
  },
];

export default function LoginPage() {
  const router = useRouter();

  // Nothing renders until the browser takes over: the remembered school
  // comes from localStorage, which the server can't see.
  const mounted = useIsClient();
  const [mode, setMode] = useState<LoginMode>("staff");
  const [email, setEmail] = useState("");
  const [studentId, setStudentId] = useState("");
  const [schoolId, setSchoolId] = useState(() =>
    typeof window === "undefined" ? "" : (window.localStorage.getItem(LAST_SCHOOL_KEY) ?? ""),
  );
  const [schools, setSchools] = useState<School[]>([]);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [errorKey, setErrorKey] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [slow, setSlow] = useState(false);
  const slowTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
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
    } catch (err) {
      const status = errorStatus(err);
      const serverMessage = errorMessage(err, "");
      showError(
        status === 429
          ? // The server explains account locks; fall back to the general limit.
            serverMessage || "Too many attempts. Please wait a few minutes and try again."
          : status === 401 && /disabled/i.test(serverMessage)
            ? "This account has been switched off. Ask your school administrator."
          : status === undefined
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
    <main className="relative isolate flex min-h-screen flex-col overflow-hidden bg-background">
      <FlowingBackdrop />

      <div className="mx-auto grid w-full max-w-6xl flex-1 items-center gap-12 px-6 py-12 lg:grid-cols-[1.1fr_1fr] lg:gap-16 lg:px-10">
        {/* ── About EduPulse ─────────────────────────────────────────── */}
        <section className="hidden lg:block">
          <div className="ep-fade-up">
            <Logo animated />
          </div>

          <h1 className="ep-fade-up mt-14 max-w-lg text-4xl font-semibold leading-tight tracking-tight [animation-delay:80ms] xl:text-[2.75rem]">
            Every student&apos;s progress, <span className="text-primary">at a glance.</span>
          </h1>
          <p className="ep-fade-up mt-5 max-w-lg text-base leading-relaxed text-muted-foreground [animation-delay:140ms]">
            EduPulse brings quizzes, practice and BECE mock results together, so teachers know
            exactly where each student stands. Students are informed of their strengths and
            weaknesses heading into their final exam, and parents are kept in the loop of how
            their wards are doing academically.
          </p>

          <ul className="mt-10 space-y-6">
            {HIGHLIGHTS.map((item, i) => (
              <li
                key={item.title}
                className="ep-fade-up flex items-start gap-4"
                style={{ animationDelay: `${220 + i * 90}ms` }}
              >
                <item.icon className="mt-0.5 h-10 w-10 shrink-0" />
                <div>
                  <p className="font-semibold">{item.title}</p>
                  <p className="mt-0.5 max-w-md text-sm text-muted-foreground">{item.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        {/* ── Sign-in form ────────────────────────────────────────────── */}
        <section className="flex justify-center">
          <div className="w-full max-w-md rounded-3xl border border-white/60 bg-card/75 p-7 shadow-[0_24px_60px_-28px_rgb(35_49_64/0.35)] backdrop-blur-xl sm:p-9 dark:border-white/10">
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
                    placeholder="e.g. SSA001"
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

            <p className="mt-8 text-center text-xs text-muted-foreground">
              {mode === "student"
                ? "Forgot your password? Ask your school admin to reset it."
                : "Trouble signing in? Contact your school administrator."}
            </p>
          </div>
        </section>
      </div>

      <footer className="relative py-5 text-center text-xs text-muted-foreground">
        &copy; 2026 EduPulse
      </footer>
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

/**
 * Soft blue circles that drift slowly and blend into each other behind the
 * whole page. Kept low-contrast so the text and form stay the focus.
 */
function FlowingBackdrop() {
  const blobs = [
    { color: "var(--brand-mist)", size: "46rem", top: "-14rem", left: "-12rem", opacity: 0.75, anim: "ep-drift-a 26s" },
    { color: "var(--brand-sky)", size: "36rem", top: "38%", left: "28%", opacity: 0.4, anim: "ep-drift-b 32s" },
    { color: "var(--brand)", size: "34rem", top: "-10rem", left: "62%", opacity: 0.3, anim: "ep-drift-c 28s" },
    { color: "var(--brand-mist)", size: "40rem", top: "55%", left: "-8rem", opacity: 0.55, anim: "ep-drift-b 36s reverse" },
    { color: "var(--brand-sky)", size: "30rem", top: "60%", left: "70%", opacity: 0.35, anim: "ep-drift-a 30s reverse" },
  ];
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      {blobs.map((b, i) => (
        <span
          key={i}
          className="absolute rounded-full blur-3xl"
          style={{
            width: b.size,
            height: b.size,
            top: b.top,
            left: b.left,
            opacity: b.opacity,
            background: `radial-gradient(circle at 50% 50%, ${b.color} 0%, transparent 68%)`,
            animation: `${b.anim} ease-in-out infinite alternate`,
          }}
        />
      ))}
    </div>
  );
}

/** A line chart that rises in green and falls in red. */
function TrendIcon({ className }: { className?: string }) {
  const up = "#16a34a";
  const down = "#dc2626";
  const segments: Array<[number, number, number, number, string]> = [
    [4, 30, 12, 20, up],
    [12, 20, 18, 26, down],
    [18, 26, 27, 12, up],
    [27, 12, 32, 18, down],
    [32, 18, 37, 7, up],
  ];
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden>
      <path d="M3 4v33h35" fill="none" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.6" strokeLinecap="round" />
      {segments.map(([x1, y1, x2, y2, color], i) => (
        <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={color} strokeWidth="2.6" strokeLinecap="round" />
      ))}
      <path d="M33.5 6.5 37 7l-.6 3.6" fill="none" stroke={up} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** An open book. */
function OpenBookIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden>
      <path d="M3 10.5c5.5-1.8 11-1.2 17 2.2v21c-6-3.2-11.5-3.8-17-2.2z" fill="#a0522d" />
      <path d="M37 10.5c-5.5-1.8-11-1.2-17 2.2v21c6-3.2 11.5-3.8 17-2.2z" fill="#8b4513" />
      <path d="M5 9c5-1.6 10-.9 15 2.3v20.4c-5-3-10-3.6-15-2.1z" fill="#fff8e7" stroke="#d6b98a" strokeWidth="0.8" />
      <path d="M35 9c-5-1.6-10-.9-15 2.3v20.4c5-3 10-3.6 15-2.1z" fill="#fffdf6" stroke="#d6b98a" strokeWidth="0.8" />
      <g stroke="#b8a27c" strokeWidth="0.9" strokeLinecap="round">
        <path d="M8 13.5c3-.6 6-.2 9 1.2M8 17.5c3-.6 6-.2 9 1.2M8 21.5c3-.6 6-.2 9 1.2M8 25.5c3-.6 6-.2 9 1.2" />
        <path d="M32 13.5c-3-.6-6-.2-9 1.2M32 17.5c-3-.6-6-.2-9 1.2M32 21.5c-3-.6-6-.2-9 1.2M32 25.5c-3-.6-6-.2-9 1.2" />
      </g>
      <path d="M20 11.3v20.4" stroke="#c9a86a" strokeWidth="1" />
      <path d="M26 9.6v8l1.8-1.4 1.8 1.4V9.2" fill="#dc2626" />
    </svg>
  );
}

/** A dart in the bullseye of a target. */
function BullseyeIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden>
      <circle cx="18" cy="22" r="15" fill="#dc2626" />
      <circle cx="18" cy="22" r="11.2" fill="#ffffff" />
      <circle cx="18" cy="22" r="7.6" fill="#dc2626" />
      <circle cx="18" cy="22" r="4" fill="#ffffff" />
      <circle cx="18" cy="22" r="1.9" fill="#dc2626" />
      <path d="M18 22 33 7" stroke="#334155" strokeWidth="2" strokeLinecap="round" />
      <path d="M18 22l3.2-1.2-2-2z" fill="#334155" />
      <path d="M31 9l1.2-5.6 2.1 3.5zM31 9l5.6-1.2-3.5-2.1z" fill="#f59e0b" />
    </svg>
  );
}
