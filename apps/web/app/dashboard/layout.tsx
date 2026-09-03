import type { ReactNode } from "react";
import AdminSidebar from "@/components/layout/admin-sidebar";

export default function DashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-screen bg-gray-50">
      <AdminSidebar />

      <main className="flex-1">
        {children}
      </main>
    </div>
  );
}