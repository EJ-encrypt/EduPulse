/** localStorage key for the cached per-user settings (theme, motion, ...). */
export const PREFERENCES_KEY = "edupulse:preferences";

/** Forget this device's cached settings, e.g. when someone logs out of a shared lab PC. */
export function clearCachedPreferences() {
  try {
    window.localStorage.removeItem(PREFERENCES_KEY);
    document.documentElement.classList.remove("dark", "reduce-motion");
    document.documentElement.style.colorScheme = "light";
  } catch {
    // Not in a browser.
  }
}
