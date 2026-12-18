"use client";
import { errorMessage, errorStatus } from "@/lib/errors";

import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  LayoutDashboard,
  BookOpen,
  ClipboardList,
  ClipboardCheck,
  TrendingUp,
  User,
  Settings,
  Target,
  Trophy,
} from "lucide-react";

import { getToken } from "@/lib/auth";
import { logout } from "@/services/auth.service";
import api from "@/lib/axios";

import DashboardShell from "@/components/layout/dashboard-shell";
import { PageLoader } from "@/components/ui/page-loader";
import type { SidebarNavItem } from "@/components/layout/sidebar";

const TEACHER_NAV: SidebarNavItem[] = [
  { label: "Dashboard", href: "/teacher", icon: LayoutDashboard },
  { label: "Classes", href: "/teacher/classes", icon: BookOpen },
  { label: "Quizzes", href: "/teacher/quizzes", icon: ClipboardList },
  { label: "Practice", href: "/teacher/practice", icon: Target },
  { label: "BECE Pulse", href: "/teacher/bece-pulse", icon: ClipboardCheck },
  { label: "Performance", href: "/teacher/performance", icon: TrendingUp },
  { label: "Leaderboard", href: "/teacher/leaderboard", icon: Trophy },
  { label: "Profile", href: "/teacher/profile", icon: User },
  { label: "Settings", href: "/teacher/settings", icon: Settings },
];

interface TeacherIdentity {
  name: string;
  email: string | null;
}

export default function TeacherLayout({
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

  const [teacher, setTeacher] =
    useState<TeacherIdentity | null>(null);

  useEffect(() => {

    if (!getToken()) {
      router.push("/login");
      return;
    }

    async function loadIdentity() {

      try {

        const response = await api.get("/auth/profile");
        const profile = response.data;

        if (profile.role !== "TEACHER") {
          setForbidden(true);
          return;
        }

        setTeacher({
          name: `${profile.firstName} ${profile.lastName}`,
          email: profile.email,
        });

      } catch (err) {

        if (errorStatus(err) === 403) {
          setForbidden(true);
        } else {
          setError(
            errorMessage(err, "Failed to load your account."),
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

  if (!teacher) {
    return null;
  }

  return (
    <DashboardShell
      roleLabel="Teacher"
      navItems={TEACHER_NAV}
      onLogout={handleLogout}
      header={
        <div>
          <h1 className="text-lg font-semibold">
            {teacher.name}
          </h1>

          {teacher.email && (
            <p className="mt-1 text-sm text-muted-foreground">
              {teacher.email}
            </p>
          )}
        </div>
      }
    >
      {children}
    </DashboardShell>
  );
}
