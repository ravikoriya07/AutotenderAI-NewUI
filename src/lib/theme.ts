/** Where the light or dark choice is kept ("light" | "dark"). */
export const THEME_STORAGE_KEY = "autotender-theme";

/** Put the saved theme on <html>. Safe to call before React and on every load. */
export function applySavedTheme() {
  try {
    document.documentElement.classList.toggle(
      "dark",
      localStorage.getItem(THEME_STORAGE_KEY) === "dark",
    );
  } catch {
    // No storage (private mode): stay light.
  }
}

/**
 * Runs in <head> while the page is parsed, so the first paint already has
 * the saved theme: login, set-password and loading screens included.
 */
export const THEME_SCRIPT = `(function(){try{if(localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)})==="dark")document.documentElement.classList.add("dark")}catch(e){}})()`;
