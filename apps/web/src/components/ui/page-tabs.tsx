import Link from "next/link";

import { cn } from "@/lib/utils";

export interface PageTab {
  key: string;
  label: string;
}

/**
 * Tabs that switch a page's section through the URL (?tab=key), so each tab
 * can be linked to and the browser's back button works.
 */
export function PageTabs({ basePath, tabs, active }: { basePath: string; tabs: PageTab[]; active: string }) {
  return (
    <nav aria-label="Sections" className="inline-flex flex-wrap gap-1 rounded-full border bg-card p-1 shadow-sm">
      {tabs.map((t) => {
        const on = t.key === active;
        return (
          <Link
            key={t.key}
            href={`${basePath}?tab=${t.key}`}
            aria-current={on ? "page" : undefined}
            className={cn(
              "rounded-full px-4 py-1.5 text-sm font-medium transition-colors",
              on ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-brand-soft/60 hover:text-foreground",
            )}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}

/** The requested tab if it exists, otherwise the first one. */
export function pickTab(tabs: PageTab[], requested: string | string[] | undefined): string {
  const key = Array.isArray(requested) ? requested[0] : requested;
  return tabs.some((t) => t.key === key) ? key! : tabs[0].key;
}
