import type { ReactNode } from "react";
import AdminShell from "@/components/layout/admin-sidebar";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return <AdminShell>{children}</AdminShell>;
}
