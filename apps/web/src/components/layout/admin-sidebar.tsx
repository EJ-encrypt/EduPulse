"use client";

import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  BarChart3,
  Library,
  Settings,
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

const ADMIN_NAV: SidebarNavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Students", href: "/dashboard/students", icon: GraduationCap },
  { label: "Teachers", href: "/dashboard/teachers", icon: Users },
  { label: "Classes", href: "/dashboard/classes", icon: School },
  { label: "Subjects", href: "/dashboard/subjects", icon: BookOpen },
  { label: "BECE Pulse", href: "/dashboard/bece-pulse", icon: ClipboardCheck },
  { label: "Performance", href: "/dashboard/performance", icon: TrendingUp },
  { label: "Reports", href: "/dashboard/reports", icon: BarChart3 },
  { label: "Past Questions", href: "/dashboard/past-questions", icon: Library },
  { label: "Settings", href: "/dashboard/settings", icon: Settings },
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
