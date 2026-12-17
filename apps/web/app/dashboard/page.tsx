"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  ClipboardCheck,
  GraduationCap,
  School,
  UserPlus,
  Users,
} from "lucide-react";
import api from "@/lib/axios";
import { AnimatedValue } from "@/components/ui/animated-value";
import { PageLoader } from "@/components/ui/page-loader";

export default function DashboardPage() {

    const [dashboard, setDashboard] =
        useState<any>(null);

    const [loading, setLoading] =
        useState(true);

    const [error, setError] =
        useState("");


    useEffect(() => {
  async function loadDashboard() {
    try {
      const response =
        await api.get("/schools/dashboard");

      setDashboard(response.data);
    } catch (err: any) {
      setError(
        err.response?.data?.message ||
          "Failed to load dashboard.",
      );
    } finally {
      setLoading(false);
    }
  }

  loadDashboard();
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
  Here's an overview of{" "}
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

      {/* Quick Actions */}
      <div className="mt-8">
        <h2 className="text-xl font-semibold">Quick Actions</h2>
        <p className="mt-1 text-sm text-muted-foreground">Common tasks for managing your school.</p>

        <div className="ep-stagger mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[
            { href: "/dashboard/students", title: "Add Student", text: "Register a new student.", icon: UserPlus },
            { href: "/dashboard/teachers", title: "Add Teacher", text: "Create a teacher account.", icon: Users },
            { href: "/dashboard/classes", title: "Add Class", text: "Create a new class.", icon: School },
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