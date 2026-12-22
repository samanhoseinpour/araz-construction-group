const KEY = "admin-return";
const EDITOR = /^\/admin\/edit\/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

/** The page signing in goes back to, while this tab holds unsaved text of it. */
export function rememberPlace(path: string | null): void {
  try {
    if (path) sessionStorage.setItem(KEY, path);
    else sessionStorage.removeItem(KEY);
  } catch {
    // Without storage, signing in opens the inbox as before.
  }
}

export function takePlace(fallback: string): string {
  try {
    const path = sessionStorage.getItem(KEY);
    sessionStorage.removeItem(KEY);
    if (path && EDITOR.test(path)) return path;
  } catch {
    // As above.
  }
  return fallback;
}
