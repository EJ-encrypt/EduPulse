"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { CheckCircle2, Info, X, XCircle } from "lucide-react";

import {
  DEFAULT_PREFERENCES,
  getPreferences,
  updatePreferences,
  type Preferences,
} from "@/services/account.service";
import { getToken } from "@/lib/auth";
import { PREFERENCES_KEY } from "@/lib/preferences";
import { cn } from "@/lib/utils";


type ToastKind = "success" | "error" | "info";
interface Toast {
  id: number;
  kind: ToastKind;
  message: string;
}

interface AppContextValue {
  preferences: Preferences;
  /** Saves for the signed-in user; also cached on this device. */
  setPreferences: (patch: Partial<Preferences>) => Promise<void>;
  /** Reloads the signed-in user's saved preferences (after login). */
  reloadPreferences: () => Promise<void>;
  /** Pop-up message. Errors always show; others respect the user's setting. */
  notify: (message: string, kind?: ToastKind) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function readCached(): Preferences {
  try {
    const raw = window.localStorage.getItem(PREFERENCES_KEY);
    return raw ? { ...DEFAULT_PREFERENCES, ...JSON.parse(raw) } : DEFAULT_PREFERENCES;
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

function apply(prefs: Preferences) {
  const root = document.documentElement;
  const dark =
    prefs.theme === "dark" ||
    (prefs.theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  root.classList.toggle("dark", dark);
  root.style.colorScheme = dark ? "dark" : "light";
  root.classList.toggle("reduce-motion", prefs.reduceMotion);
}

export function AppProviders({ children }: { children: ReactNode }) {
  const [preferences, setState] = useState<Preferences>(DEFAULT_PREFERENCES);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(1);
  // Latest preferences for callbacks; kept in step by commit().
  const prefsRef = useRef(preferences);

  const commit = useCallback((prefs: Preferences) => {
    prefsRef.current = prefs;
    setState(prefs);
    apply(prefs);
    window.localStorage.setItem(PREFERENCES_KEY, JSON.stringify(prefs));
  }, []);

  const reloadPreferences = useCallback(async () => {
    if (!getToken()) return;
    try {
      commit(await getPreferences());
    } catch {
      // Keep the cached preferences if the server can't be reached.
    }
  }, [commit]);

  useEffect(() => {
    // Cached first (instant), then the server copy.
    void Promise.resolve(readCached()).then(commit).then(reloadPreferences);
    // Follow the operating system when the theme is "system".
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => apply(prefsRef.current);
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [commit, reloadPreferences]);

  const notify = useCallback((message: string, kind: ToastKind = "success") => {
    if (kind !== "error" && !prefsRef.current.notifications) return;
    const id = nextId.current++;
    setToasts((list) => [...list.slice(-3), { id, kind, message }]);
    window.setTimeout(() => setToasts((list) => list.filter((t) => t.id !== id)), kind === "error" ? 6000 : 3500);
  }, []);

  const setPreferences = useCallback(
    async (patch: Partial<Preferences>) => {
      const previous = prefsRef.current;
      commit({ ...previous, ...patch });
      if (!getToken()) return;
      try {
        commit(await updatePreferences(patch));
      } catch {
        commit(previous);
        notify("Couldn't save your settings. Please try again.", "error");
      }
    },
    [commit, notify],
  );

  return (
    <AppContext.Provider value={{ preferences, setPreferences, reloadPreferences, notify }}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed bottom-4 right-4 z-[100] flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            role={t.kind === "error" ? "alert" : "status"}
            className={cn(
              "ep-fade-up pointer-events-auto flex items-start gap-3 rounded-xl border bg-card p-4 text-sm shadow-lg",
              t.kind === "error" && "border-destructive/30",
            )}
          >
            {t.kind === "success" && <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand" />}
            {t.kind === "error" && <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />}
            {t.kind === "info" && <Info className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />}
            <p className="flex-1">{t.message}</p>
            <button
              onClick={() => setToasts((list) => list.filter((x) => x.id !== t.id))}
              aria-label="Dismiss"
              className="text-muted-foreground transition-colors hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProviders");
  return ctx;
}
