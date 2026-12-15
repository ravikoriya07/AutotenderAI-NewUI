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

// The tabs on the Account page; Profile is /account itself.
export const accountTabPaths = {
  Profile: "/account",
  Security: "/account/security",
  Notifications: "/account/notifications",
  Integrations: "/account/integrations",
} as const;

export type AccountTab = keyof typeof accountTabPaths;

function accountTabForPath(path: string): AccountTab | null {
  const match = Object.entries(accountTabPaths).find(
    ([, value]) => value === path,
  );
  return match ? (match[0] as AccountTab) : null;
}

// Project ids are job ids (UUIDs) or local ids: letters, digits, - and _ only.
const projectIdPattern = /^[A-Za-z0-9_-]{1,100}$/;

export function isProjectId(id: string): boolean {
  return projectIdPattern.test(id) && id !== "completed";
}

// The tabs on a project's page, each at /projects/{id}/{tab}.
const projectTabTitles = {
  summary: "Tender Summary",
  "contract-review": "Contract Review",
  documents: "Documents",
  suppliers: "Named Suppliers",
  team: "Team",
  updates: "Updates",
} as const;

export type ProjectTab = keyof typeof projectTabTitles;

/** True for the project's overview (no section) and its tabs. */
export function isProjectTab(
  section: ProjectSection | null | undefined,
): section is ProjectTab | null | undefined {
  return !section || Object.hasOwn(projectTabTitles, section);
}

// Tabs and full-screen parts of a project, each at /projects/{id}/{section}.
export const projectSectionTitles = {
  ...projectTabTitles,
  estimating: "Estimating",
  "estimating/schedule-of-works": "Schedule of Works",
  "estimating/quantity-takeoff": "Quantity Takeoff",
  "estimating/enquiry-management": "Enquiry Management",
  "bid-writing": "Bid Writing",
} as const;

export type ProjectSection = keyof typeof projectSectionTitles;

function isProjectSection(value: string): value is ProjectSection {
  return Object.hasOwn(projectSectionTitles, value);
}

export function projectPath(id: string, section?: ProjectSection): string {
  const path = `${appPagePaths.Projects}/${id}`;
  return section ? `${path}/${section}` : path;
}

export type AppLocation = {
  page: AppPage;
  projectId?: string;
  projectSection?: ProjectSection;
  accountTab?: AccountTab;
};

/** The page (and project, for /projects/{id}) a URL path shows, or null. */
export function locationForPath(pathname: string): AppLocation | null {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  const page = pageForPath(path);
  if (page) return { page };
  const accountTab = accountTabForPath(path);
  if (accountTab) return { page: "Account", accountTab };
  const [, project, section] =
    /^\/projects\/([^/]+)(?:\/([^/]+(?:\/[^/]+)?))?$/.exec(path) ?? [];
  if (!project || !isProjectId(project)) return null;
  if (section === undefined) return { page: "Projects", projectId: project };
  return isProjectSection(section)
    ? { page: "Projects", projectId: project, projectSection: section }
    : null;
}

/**
 * Where to go after logging in. Only the app's own page paths are accepted
 * (an exact match), so a link cannot send people to another site.
 */
export function safeReturnPath(raw: string | null | undefined): string | null {
  if (typeof raw !== "string") return null;
  const location = locationForPath(raw);
  if (!location) return null;
  if (location.projectId)
    return projectPath(location.projectId, location.projectSection);
  return location.accountTab
    ? accountTabPaths[location.accountTab]
    : appPagePaths[location.page];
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
