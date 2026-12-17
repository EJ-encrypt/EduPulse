"use client";

import { useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { LucideIcon } from "lucide-react";
import { LogOut, X } from "lucide-react";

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
  /** Small screens: whether the slide-out menu is open. */
  open?: boolean;
  onClose?: () => void;
}

/** The section root (e.g. /student) is active only on exact match. */
function isActive(pathname: string, href: string, roots: string[]) {
  if (pathname === href) return true;
  if (roots.includes(href)) return false;
  return pathname.startsWith(`${href}/`);
}

export default function Sidebar({ roleLabel, navItems, onLogout, open = false, onClose }: SidebarProps) {
  const pathname = usePathname();
  const roots = navItems.length ? [navItems[0].href] : [];
  const activeIndex = navItems.findIndex((item) => isActive(pathname, item.href, roots));

  // One highlight that slides to the selected tab instead of each tab
  // lighting up on its own. It jumps into place on first paint, then glides.
  const listRef = useRef<HTMLUListElement>(null);
  const [indicator, setIndicator] = useState<{ top: number; height: number } | null>(null);
  const [animate, setAnimate] = useState(false);

  useLayoutEffect(() => {
    // The highlight is itself a child of the list, so pick the items only.
    const item = listRef.current?.querySelectorAll<HTMLElement>(":scope > li")[activeIndex];
    if (!item) {
      setIndicator(null);
      return;
    }
    setIndicator({ top: item.offsetTop, height: item.offsetHeight });
    if (!animate) {
      const id = requestAnimationFrame(() => setAnimate(true));
      return () => cancelAnimationFrame(id);
    }
  }, [activeIndex, navItems.length, animate]);

  return (
    <aside
      className={cn(
        "fixed inset-y-0 left-0 z-40 flex h-screen w-64 shrink-0 flex-col bg-sidebar text-sidebar-foreground transition-transform duration-300 ease-out lg:sticky lg:top-0 lg:translate-x-0",
        open ? "translate-x-0 shadow-2xl" : "-translate-x-full",
      )}
    >
      {onClose && (
        <button
          onClick={onClose}
          aria-label="Close menu"
          className="absolute right-3 top-5 flex h-9 w-9 items-center justify-center rounded-lg text-sidebar-foreground hover:bg-sidebar-accent lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      )}
      <div className="px-6 pb-5 pt-6">
        <Link href={navItems[0]?.href ?? "/"} className="inline-block transition-opacity hover:opacity-90">
          <Logo tone="dark" />
        </Link>
        <p className="mt-3 flex w-fit rounded-full border border-sidebar-border px-2.5 py-0.5 text-xs font-medium tracking-wide text-sidebar-foreground/80">
          {roleLabel}
        </p>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 pb-4">
        <ul ref={listRef} className="relative space-y-1">
          {indicator && (
            <span
              aria-hidden
              className={cn(
                "pointer-events-none absolute inset-x-0 z-0 rounded-lg bg-sidebar-primary shadow-[0_6px_16px_-6px_var(--sidebar-primary)]",
                animate && "transition-[top,height] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]",
              )}
              style={{ top: indicator.top, height: indicator.height }}
            />
          )}
          {navItems.map((item) => {
            const active = isActive(pathname, item.href, roots);
            const Icon = item.icon;

            return (
              <li key={item.href} className="relative z-10">
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors duration-300",
                    active
                      ? "text-sidebar-primary-foreground"
                      : "hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                  )}
                >
                  <Icon
                    className={cn(
                      "h-4 w-4 shrink-0 transition-transform duration-200",
                      !active && "group-hover:scale-110 group-hover:text-sidebar-primary",
                    )}
                  />
                  <span className="flex-1">{item.label}</span>
                  {item.badge && (
                    <span
                      className={cn(
                        "rounded-full px-1.5 py-px text-[10px] font-semibold uppercase tracking-wide",
                        active ? "bg-sidebar-primary-foreground/15" : "bg-sidebar-primary/20 text-sidebar-primary",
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
