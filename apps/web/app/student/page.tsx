"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  ClipboardCheck,
  ClipboardList,
  FileCheck2,
  Target,
  TrendingUp,
} from "lucide-react";

import { PageLoader } from "@/components/ui/page-loader";
import { CountUp } from "@/components/ui/count-up";

import {
  getStudentDashboard,
  getStudentSubjects,
  getSubjectQuizzes,
} from "@/services/students.service";
import { errorMessage } from "@/lib/errors";

interface DashboardSummary {
  subjectsCount: number;
  quizzesTaken: number;
  averagePercentage: number;
}

interface Subject {
  subjectId: string;
  subjectName: string;
}

export default function StudentDashboardPage() {
  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const [summary, setSummary] =
    useState<DashboardSummary | null>(null);

  const [availableCount, setAvailableCount] =
    useState<number | null>(null);

  useEffect(() => {

    async function load() {

      try {

        const [dashboardData, subjectsData] =
          await Promise.all([
            getStudentDashboard(),
            getStudentSubjects(),
          ]);

        setSummary(dashboardData.summary);

        const results =
          await Promise.allSettled(
            (subjectsData as Subject[]).map(
              (subject) => getSubjectQuizzes(subject.subjectId),
            ),
          );

        const total = results.reduce((sum, result) => {
          if (result.status !== "fulfilled") {
            return sum;
          }

          return sum + (result.value.availableQuizzes?.length ?? 0);
        }, 0);

        setAvailableCount(total);

      } catch (err) {

        setError(
          errorMessage(err, "Failed to load your dashboard."),
        );

      } finally {
        setLoading(false);
      }

    }

    load();

  }, []);

  if (loading) {
    return <PageLoader label="Loading your dashboard…" />;
  }

  if (error) {
    return <p className="text-destructive">{error}</p>;
  }

  if (!summary) {
    return null;
  }

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  const stats = [
    { label: "Subjects", value: summary.subjectsCount, suffix: "", icon: BookOpen },
    { label: "Quizzes taken", value: summary.quizzesTaken, suffix: "", icon: ClipboardList },
    { label: "Average score", value: summary.averagePercentage, suffix: "%", icon: TrendingUp },
  ];

  const actions = [
    {
      href: "/student/quizzes",
      icon: ClipboardList,
      title: "Take a quiz",
      text:
        availableCount === null
          ? "See quizzes from your teachers."
          : availableCount === 0
            ? "You're all caught up for now."
            : `${availableCount} quiz${availableCount === 1 ? "" : "zes"} waiting for you.`,
      highlight: (availableCount ?? 0) > 0,
    },
    {
      href: "/student/practice",
      icon: Target,
      title: "Practise past questions",
      text: "BECE questions, marked when you submit.",
      badge: "New",
    },
    {
      href: "/student/bece-pulse",
      icon: ClipboardCheck,
      title: "BECE Pulse",
      text: "Your mock results and readiness.",
    },
    {
      href: "/student/results",
      icon: FileCheck2,
      title: "My results",
      text: "Scores by subject and topic.",
    },
  ];

  return (
    <div className="mx-auto max-w-6xl">
      <div className="relative overflow-hidden rounded-2xl bg-ink px-8 py-8 text-ink-foreground">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full opacity-40 blur-3xl"
          style={{ background: "radial-gradient(circle, var(--brand), transparent 70%)" }}
        />
        <p className="relative text-sm text-brand">{greeting}</p>
        <h1 className="relative mt-1 text-2xl font-semibold sm:text-3xl">Ready to learn something today?</h1>
        <p className="relative mt-2 max-w-xl text-sm text-ink-foreground/70">
          {(availableCount ?? 0) > 0
            ? `You have ${availableCount} quiz${availableCount === 1 ? "" : "zes"} to do. Finish them, then keep sharpening your skills in Practice.`
            : "No quizzes waiting right now. A short practice session keeps you sharp for the BECE."}
        </p>
        <Link
          href={(availableCount ?? 0) > 0 ? "/student/quizzes" : "/student/practice"}
          className="ep-btn group relative mt-5 inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium"
        >
          {(availableCount ?? 0) > 0 ? "Go to my quizzes" : "Start practising"}
          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
        </Link>
      </div>

      <div className="ep-stagger mt-6 grid gap-4 md:grid-cols-3">
        {stats.map((stat) => (
          <div key={stat.label} className="ep-card flex items-center gap-4 p-6">
            <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-soft text-brand-strong">
              <stat.icon className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm text-muted-foreground">{stat.label}</p>
              <p className="mt-0.5 text-3xl font-bold">
                <CountUp value={stat.value} suffix={stat.suffix} />
              </p>
            </div>
          </div>
        ))}
      </div>

      <h2 className="mt-8 text-lg font-semibold">Jump back in</h2>
      <div className="ep-stagger mt-3 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {actions.map((action) => (
          <Link key={action.href} href={action.href} className="ep-card ep-card-link group p-5">
            <div className="flex items-center justify-between">
              <span
                className={
                  action.highlight
                    ? "flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground"
                    : "flex h-10 w-10 items-center justify-center rounded-xl bg-brand-soft text-brand-strong transition-colors group-hover:bg-primary group-hover:text-primary-foreground"
                }
              >
                <action.icon className="h-5 w-5" />
              </span>
              {action.badge && (
                <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-brand-strong">
                  {action.badge}
                </span>
              )}
            </div>
            <p className="mt-4 font-semibold">{action.title}</p>
            <p className="mt-1 text-sm text-muted-foreground">{action.text}</p>
            <ArrowRight className="mt-3 h-4 w-4 text-muted-foreground transition-all group-hover:translate-x-1 group-hover:text-brand" />
          </Link>
        ))}
      </div>
    </div>
  );
}
