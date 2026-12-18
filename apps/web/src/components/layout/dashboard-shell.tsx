"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";

import Sidebar, { type SidebarNavItem } from "./sidebar";
import { Logo } from "@/components/brand/logo";
import { cn } from "@/lib/utils";
import { useApp } from "@/components/providers/app-providers";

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
  // The menu is open only on the page it was opened on, so navigating closes it.
  const [menuOpenOn, setMenuOpenOn] = useState<string | null>(null);
  const menuOpen = menuOpenOn === pathname;
  const setMenuOpen = (open: boolean) => setMenuOpenOn(open ? pathname : null);
  const { reloadPreferences } = useApp();

  // Load the signed-in user's own settings (they may differ from the last
  // person who used this computer).
  useEffect(() => {
    reloadPreferences();
  }, [reloadPreferences]);

  return (
    <div className="flex min-h-screen bg-background">
      <Sidebar
        roleLabel={roleLabel}
        navItems={navItems}
        onLogout={onLogout}
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
      />
      {menuOpen && (
        <div
          aria-hidden
          onClick={() => setMenuOpen(false)}
          className="fixed inset-0 z-30 bg-ink/50 backdrop-blur-sm animate-in fade-in lg:hidden"
        />
      )}

      <div className="flex min-h-screen min-w-0 flex-1 flex-col">
        {/* Small screens: top bar with the menu button. */}
        <div className="sticky top-0 z-20 flex items-center gap-3 border-b bg-card/90 px-4 py-3 backdrop-blur lg:hidden">
          <button
            onClick={() => setMenuOpen(true)}
            aria-label="Open menu"
            className="flex h-9 w-9 items-center justify-center rounded-lg border transition-colors hover:bg-muted"
          >
            <Menu className="h-5 w-5" />
          </button>
          <Logo wordClassName="text-lg" className="[&_svg]:h-7 [&_svg]:w-7" />
        </div>

        {header && (
          <header className="border-b bg-card/85 px-4 py-4 backdrop-blur supports-[backdrop-filter]:bg-card/70 sm:px-8 lg:sticky lg:top-0 lg:z-10">
            {header}
          </header>
        )}

        {/* Keyed by route so each page fades in when you navigate. */}
        <main key={pathname} className={cn("ep-fade-up flex-1", padded && "p-4 sm:p-6 lg:p-8")}>
          {children}
        </main>
      </div>
    </div>
  );
}
