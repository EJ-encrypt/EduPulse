"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { LucideIcon } from "lucide-react";
import { LogOut } from "lucide-react";

import { Logo } from "@/components/brand/logo";
import { cn } from "@/lib/utils";

export interface SidebarNavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  /** Small tag shown next to the label, e.g. "New". */
  badge?: string;
}

interface SidebarProps {
  roleLabel: string;
  navItems: SidebarNavItem[];
  onLogout: () => void;
}

/** The section root (e.g. /student) is active only on exact match. */
function isActive(pathname: string, href: string, roots: string[]) {
  if (pathname === href) return true;
  if (roots.includes(href)) return false;
  return pathname.startsWith(`${href}/`);
}

export default function Sidebar({ roleLabel, navItems, onLogout }: SidebarProps) {
  const pathname = usePathname();
  const roots = navItems.length ? [navItems[0].href] : [];

  return (
    <aside className="sticky top-0 flex h-screen w-64 shrink-0 flex-col bg-sidebar text-sidebar-foreground">
      <div className="px-6 pb-5 pt-6">
        <Link href={navItems[0]?.href ?? "/"} className="inline-block transition-opacity hover:opacity-90">
          <Logo tone="dark" />
        </Link>
        <p className="mt-3 flex w-fit rounded-full border border-sidebar-border px-2.5 py-0.5 text-xs font-medium tracking-wide text-sidebar-foreground/80">
          {roleLabel}
        </p>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 pb-4">
        <ul className="space-y-1">
          {navItems.map((item) => {
            const active = isActive(pathname, item.href, roots);
            const Icon = item.icon;

            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200",
                    active
                      ? "bg-sidebar-primary text-sidebar-primary-foreground shadow-[0_6px_16px_-6px_var(--brand)]"
                      : "hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                  )}
                >
                  <Icon
                    className={cn(
                      "h-4 w-4 shrink-0 transition-transform duration-200",
                      !active && "group-hover:scale-110 group-hover:text-brand",
                    )}
                  />
                  <span className="flex-1">{item.label}</span>
                  {item.badge && (
                    <span
                      className={cn(
                        "rounded-full px-1.5 py-px text-[10px] font-semibold uppercase tracking-wide",
                        active ? "bg-white/20" : "bg-brand/20 text-brand",
                      )}
                    >
                      {item.badge}
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="border-t border-sidebar-border p-3">
        <button
          onClick={onLogout}
          className="group flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
        >
          <LogOut className="h-4 w-4 shrink-0 transition-transform group-hover:-translate-x-0.5" />
          Log out
        </button>
      </div>
    </aside>
  );
}
