"use client";

import type { ReactNode } from "react";

import Sidebar, { type SidebarNavItem } from "./sidebar";

interface DashboardShellProps {
  roleLabel: string;
  navItems: SidebarNavItem[];
  onLogout: () => void;
  header?: ReactNode;
  children: ReactNode;
}

export default function DashboardShell({
  roleLabel,
  navItems,
  onLogout,
  header,
  children,
}: DashboardShellProps) {
  return (
    <div className="flex min-h-screen bg-gray-50">

      <Sidebar
        roleLabel={roleLabel}
        navItems={navItems}
        onLogout={onLogout}
      />

      <div className="flex min-h-screen flex-1 flex-col">

        {header && (
          <header className="border-b bg-white px-8 py-5">
            {header}
          </header>
        )}

        <main className="flex-1 overflow-y-auto p-8">
          {children}
        </main>

      </div>

    </div>
  );
}
