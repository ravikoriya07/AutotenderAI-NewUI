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

// The tabs on the Settings page; Members & roles is /settings itself.
export const settingsTabPaths = {
  "Members & roles": "/settings",
  Company: "/settings/company",
  Security: "/settings/security",
  Notifications: "/settings/notifications",
  Billing: "/settings/billing",
} as const;

export type SettingsTab = keyof typeof settingsTabPaths;

function tabForPath<Tab extends string>(
  paths: Record<Tab, string>,
  path: string,
): Tab | null {
  const match = (Object.keys(paths) as Tab[]).find(
    (tab) => paths[tab] === path,
  );
  return match ?? null;
}

// Project ids are job ids (UUIDs) or local ids: letters, digits, - and _ only.
const projectIdPattern = /^[A-Za-z0-9_-]{1,100}$/;

// /projects/completed and /projects/new are pages, not projects.
const reservedProjectPaths = ["completed", "new"];

export function isProjectId(id: string): boolean {
  return projectIdPattern.test(id) && !reservedProjectPaths.includes(id);
}

/** The New project screen. */
export const newProjectPath = `${appPagePaths.Projects}/new`;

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
  "estimating/bill-of-quantities": "Bill of Quantities",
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
  settingsTab?: SettingsTab;
  newProject?: boolean;
};

/** The page (and project, for /projects/{id}) a URL path shows, or null. */
export function locationForPath(pathname: string): AppLocation | null {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  const page = pageForPath(path);
  if (page) return { page };
  if (path === newProjectPath) return { page: "Projects", newProject: true };
  const accountTab = tabForPath(accountTabPaths, path);
  if (accountTab) return { page: "Account", accountTab };
  const settingsTab = tabForPath(settingsTabPaths, path);
  if (settingsTab) return { page: "Settings", settingsTab };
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
  if (location.newProject) return newProjectPath;
  if (location.projectId)
    return projectPath(location.projectId, location.projectSection);
  if (location.accountTab) return accountTabPaths[location.accountTab];
  if (location.settingsTab) return settingsTabPaths[location.settingsTab];
  return appPagePaths[location.page];
}

/** Pages for people who are not signed in: no session needed, no sign-out on 401. */
export const PUBLIC_AUTH_PATHS: ReadonlySet<string> = new Set([
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
]);

/** Opened from an e-mailed link: works whether or not someone is signed in here. */
export const RESET_PASSWORD_PATH = "/reset-password";

/** /login, /register or /set-password, carrying the page to return to when it is safe. */
export function authPath(
  base: "/login" | "/register" | "/set-password",
  returnTo: string | null | undefined,
  extra: Record<string, string> = {},
): string {
  const params = new URLSearchParams(extra);
  const next = safeReturnPath(returnTo);
  if (next && next !== appPagePaths.Dashboard) params.set("next", next);
  const query = params.toString();
  return query ? `${base}?${query}` : base;
}
