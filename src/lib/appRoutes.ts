// The only URLs the client UI answers to; anything else is a 404.
export const appPagePaths = {
  Dashboard: "/dashboard",
  Projects: "/projects",
  "Completed projects": "/projects/completed",
  Library: "/library",
  Analytics: "/analytics",
  Account: "/account",
  Settings: "/settings",
} as const;

export type AppPage = keyof typeof appPagePaths;

export function pageForPath(pathname: string): AppPage | null {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  const match = Object.entries(appPagePaths).find(
    ([, value]) => value === path,
  );
  return match ? (match[0] as AppPage) : null;
}

/**
 * Where to go after logging in. Only one of the app's own page paths is
 * accepted (an exact match), so a link cannot send people to another site.
 */
export function safeReturnPath(raw: string | null | undefined): string | null {
  if (typeof raw !== "string") return null;
  const page = pageForPath(raw);
  return page ? appPagePaths[page] : null;
}

/** /login or /register, carrying the page to return to when it is safe. */
export function authPath(
  base: "/login" | "/register",
  returnTo: string | null | undefined,
  extra: Record<string, string> = {},
): string {
  const params = new URLSearchParams(extra);
  const next = safeReturnPath(returnTo);
  if (next && next !== appPagePaths.Dashboard) params.set("next", next);
  const query = params.toString();
  return query ? `${base}?${query}` : base;
}
