"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";

import Sidebar, { type SidebarNavItem } from "./sidebar";
import { cn } from "@/lib/utils";

interface DashboardShellProps {
  roleLabel: string;
  navItems: SidebarNavItem[];
  onLogout: () => void;
  header?: ReactNode;
  /** Pages that add their own padding (the admin area) pass false. */
  padded?: boolean;
  children: ReactNode;
}

export default function DashboardShell({
  roleLabel,
  navItems,
  onLogout,
  header,
  padded = true,
  children,
}: DashboardShellProps) {
  const pathname = usePathname();

  return (
    <div className="flex min-h-screen bg-background">
      <Sidebar roleLabel={roleLabel} navItems={navItems} onLogout={onLogout} />

      <div className="flex min-h-screen min-w-0 flex-1 flex-col">
        {header && (
          <header className="sticky top-0 z-10 border-b bg-card/85 px-8 py-4 backdrop-blur supports-[backdrop-filter]:bg-card/70">
            {header}
          </header>
        )}

        {/* Keyed by route so each page fades in when you navigate. */}
        <main key={pathname} className={cn("ep-fade-up flex-1", padded && "p-8")}>
          {children}
        </main>
      </div>
    </div>
  );
}
