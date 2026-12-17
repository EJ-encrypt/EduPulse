import { LogoMark } from "@/components/brand/logo";
import { cn } from "@/lib/utils";

/** Branded loading state for whole pages and sections. */
export function PageLoader({ label = "Loading…", fullScreen = false }: { label?: string; fullScreen?: boolean }) {
  return (
    <div
      role="status"
      className={cn(
        "flex flex-col items-center justify-center gap-4 text-sm text-muted-foreground",
        fullScreen ? "min-h-screen" : "py-24",
      )}
    >
      <LogoMark className="h-12 w-12 animate-pulse" />
      <span>{label}</span>
    </div>
  );
}

/** Grey placeholder blocks shown while content loads. */
export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-lg bg-muted", className)} />;
}
