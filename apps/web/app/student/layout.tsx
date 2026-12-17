"use client";

import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  LayoutDashboard,
  BookOpen,
  ClipboardList,
  ClipboardCheck,
  FileCheck2,
  TrendingUp,
  Target,
  AlertTriangle,
  User,
  Settings,
} from "lucide-react";

import { getToken } from "@/lib/auth";
import { logout } from "@/services/auth.service";
import { getStudentDashboard } from "@/services/students.service";

import DashboardShell from "@/components/layout/dashboard-shell";
import { PageLoader } from "@/components/ui/page-loader";
import type { SidebarNavItem } from "@/components/layout/sidebar";

const STUDENT_NAV: SidebarNavItem[] = [
  { label: "Dashboard", href: "/student", icon: LayoutDashboard },
  { label: "Subjects", href: "/student/subjects", icon: BookOpen },
  { label: "Quizzes", href: "/student/quizzes", icon: ClipboardList },
  { label: "Practice", href: "/student/practice", icon: Target, badge: "New" },
  { label: "Results", href: "/student/results", icon: FileCheck2 },
  { label: "BECE Pulse", href: "/student/bece-pulse", icon: ClipboardCheck },
  { label: "Performance", href: "/student/performance", icon: TrendingUp },
  { label: "Weak Areas", href: "/student/weak-areas", icon: AlertTriangle },
  { label: "Profile", href: "/student/profile", icon: User },
  { label: "Settings", href: "/student/settings", icon: Settings },
];

interface StudentIdentity {
  name: string;
  studentId: string | null;
  class: string | null;
  schoolName: string | null;
}

export default function StudentLayout({
  children,
}: {
  children: ReactNode;
}) {
  const router = useRouter();

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const [forbidden, setForbidden] =
    useState(false);

  const [student, setStudent] =
    useState<StudentIdentity | null>(null);

  useEffect(() => {

    if (!getToken()) {
      router.push("/login");
      return;
    }

    async function loadIdentity() {

      try {

        const dashboard =
          await getStudentDashboard();

        setStudent(dashboard.student);

      } catch (err: any) {

        if (err.response?.status === 403) {
          setForbidden(true);
        } else {
          setError(
            err.response?.data?.message ||
              "Failed to load your account.",
          );
        }

      } finally {
        setLoading(false);
      }

    }

    loadIdentity();

  }, [router]);

  async function handleLogout() {
    try {
      await logout();
    } finally {
      router.push("/login");
    }
  }

  if (loading) {
    return <PageLoader fullScreen />;
  }

  if (forbidden) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <p className="text-destructive">
          You don&apos;t have access to this page.
        </p>
      </main>
    );
  }

  if (error) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <p className="text-destructive">
          {error}
        </p>
      </main>
    );
  }

  if (!student) {
    return null;
  }

  return (
    <DashboardShell
      roleLabel="Student"
      navItems={STUDENT_NAV}
      onLogout={handleLogout}
      header={
        <div>
          <h1 className="text-lg font-semibold">
            {student.name}
          </h1>

          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-sm text-muted-foreground">
            <span>
              Student ID: {student.studentId ?? "—"}
            </span>

            <span>
              Class: {student.class ?? "—"}
            </span>

            {student.schoolName && (
              <span>
                School: {student.schoolName}
              </span>
            )}
          </div>
        </div>
      }
    >
      {children}
    </DashboardShell>
  );
}
