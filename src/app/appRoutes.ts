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
