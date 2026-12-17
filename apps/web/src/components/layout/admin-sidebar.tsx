"use client";

import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  ClipboardCheck,
  GraduationCap,
  LayoutDashboard,
  School,
  TrendingUp,
  Users,
} from "lucide-react";

import { logout } from "@/services/auth.service";
import DashboardShell from "./dashboard-shell";
import type { SidebarNavItem } from "./sidebar";

// Only pages that exist. Quizzes, Reports and Settings return when built.
const ADMIN_NAV: SidebarNavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Students", href: "/dashboard/students", icon: GraduationCap },
  { label: "Teachers", href: "/dashboard/teachers", icon: Users },
  { label: "Classes", href: "/dashboard/classes", icon: School },
  { label: "Subjects", href: "/dashboard/subjects", icon: BookOpen },
  { label: "BECE Pulse", href: "/dashboard/bece-pulse", icon: ClipboardCheck },
  { label: "Performance", href: "/dashboard/performance", icon: TrendingUp },
];

export default function AdminShell({ children }: { children: ReactNode }) {
  const router = useRouter();

  async function handleLogout() {
    try {
      await logout();
    } finally {
      router.push("/login");
    }
  }

  return (
    <DashboardShell
      roleLabel="School Administration"
      navItems={ADMIN_NAV}
      onLogout={handleLogout}
      padded={false}
    >
      {children}
    </DashboardShell>
  );
}
