"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  ClipboardCheck,
  GraduationCap,
  School,
  Trophy,

  Users,
} from "lucide-react";
import { getAdminHighlights, type AdminHighlights } from "@/services/insights.service";
import api from "@/lib/axios";
import { AnimatedValue } from "@/components/ui/animated-value";
import { PageLoader } from "@/components/ui/page-loader";
import { errorMessage } from "@/lib/errors";

interface AdminDashboard {
  school: { name: string };
  summary: { students: number; teachers: number; classes: number; subjects: number };
}

export default function DashboardPage() {

    const [dashboard, setDashboard] =
        useState<AdminDashboard | null>(null);

    const [loading, setLoading] =
        useState(true);

    const [error, setError] =
        useState("");

    const [highlights, setHighlights] =
        useState<AdminHighlights | null>(null);


    useEffect(() => {
  async function loadDashboard() {
    try {
      const response =
        await api.get("/schools/dashboard");

      setDashboard(response.data);
    } catch (err) {
      setError(
        errorMessage(err, "Failed to load dashboard."),
      );
    } finally {
      setLoading(false);
    }
  }

  loadDashboard();
  getAdminHighlights().then(setHighlights).catch(() => setHighlights(null));
}, []);    

if (loading) {
  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <PageLoader label="Loading dashboard…" />
    </div>
  );
}

if (error) {
  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <p className="text-destructive">
        {error}
      </p>
    </div>
  );
}

if (!dashboard) {
  return null;
}

  return (
    <div className="p-4 sm:p-6 lg:p-8">

      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold">
  Welcome back!
</h1>

<p className="mt-1 text-muted-foreground">
  Here&apos;s an overview of{" "}
  <span className="font-medium text-foreground">
    {dashboard.school.name}
  </span>
  .
</p>
      </div>


      {/* Statistics */}
      <div className="ep-stagger grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Students", value: dashboard.summary.students, icon: GraduationCap },
          { label: "Teachers", value: dashboard.summary.teachers, icon: Users },
          { label: "Classes", value: dashboard.summary.classes, icon: School },
          { label: "Subjects", value: dashboard.summary.subjects, icon: BookOpen },
        ].map((stat) => (
          <div key={stat.label} className="ep-card flex items-center gap-4 p-6">
            <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-soft text-brand-strong">
              <stat.icon className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm text-muted-foreground">{stat.label}</p>
              <p className="mt-0.5 text-3xl font-bold">
                <AnimatedValue value={stat.value} />
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* Highlights from the latest mocks */}
      <div className="ep-stagger mt-8 grid gap-4 lg:grid-cols-2">
        <section className="ep-card p-6">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
              <Trophy className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-semibold">Top students</h2>
              <p className="text-sm text-muted-foreground">Best aggregate in each class, latest mock</p>
            </div>
          </div>
          {!highlights ? (
            <p className="mt-5 text-sm text-muted-foreground">Loading…</p>
          ) : highlights.topStudents.length === 0 ? (
            <p className="mt-5 text-sm text-muted-foreground">Top students appear once mock results are entered.</p>
          ) : (
            <ul className="mt-4 divide-y">
              {highlights.topStudents.map((s) => (
                <li key={`${s.className}-${s.name}`} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{s.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {s.mockName}
                      {s.joint && " · joint top"}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium">{s.className}</span>
                    <span className="w-14 text-right text-sm font-semibold text-primary">Agg {s.aggregate}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="ep-card p-6">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
              <AlertTriangle className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-semibold">Needs attention</h2>
              <p className="text-sm text-muted-foreground">
                {highlights?.needsAttention.basis === "weakest"
                  ? "Weakest aggregates in the latest mock"
                  : "Biggest drops since the previous mock"}
              </p>
            </div>
          </div>
          {!highlights ? (
            <p className="mt-5 text-sm text-muted-foreground">Loading…</p>
          ) : highlights.needsAttention.students.length === 0 ? (
            <p className="mt-5 text-sm text-muted-foreground">Nobody to flag yet. This fills in once mock results are entered.</p>
          ) : (
            <ul className="mt-4 divide-y">
              {highlights.needsAttention.students.map((s) => (
                <li key={`${s.className}-${s.name}`} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{s.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {"change" in s ? `Aggregate ${s.previousAggregate} → ${s.aggregate}` : `Aggregate ${s.aggregate}`}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium">{s.className}</span>
                    {"change" in s && (
                      <span className="w-14 text-right text-sm font-semibold text-destructive">+{s.change}</span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Quick Actions */}
      <div className="mt-8">
        <h2 className="text-xl font-semibold">Quick Actions</h2>
        <p className="mt-1 text-sm text-muted-foreground">Common tasks for managing your school.</p>

        <div className="ep-stagger mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[
            { href: "/dashboard/classes", title: "Add Students", text: "Open a class and register its students.", icon: GraduationCap },
            { href: "/dashboard/teachers", title: "Add Teacher", text: "Create a teacher account.", icon: Users },
            { href: "/dashboard/classes", title: "Classes", text: "Create classes and see registers.", icon: School },
            { href: "/dashboard/bece-pulse", title: "BECE Pulse", text: "Mocks, results and readiness.", icon: ClipboardCheck },
          ].map((action) => (
            <Link key={action.title} href={action.href} className="ep-card ep-card-link group p-5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-soft text-brand-strong transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                <action.icon className="h-5 w-5" />
              </span>
              <p className="mt-4 font-semibold">{action.title}</p>
              <p className="mt-1 text-sm text-muted-foreground">{action.text}</p>
              <ArrowRight className="mt-3 h-4 w-4 text-muted-foreground transition-all group-hover:translate-x-1 group-hover:text-brand" />
            </Link>
          ))}
        </div>
      </div>

    </div>
  );
}