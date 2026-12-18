import { changePage } from "../shared/changePage";
import { Assistant } from "../shared/Assistant";
import { readPermissions, RoleAccess } from "../features/settings/roleAccess";
import { getAuthAccess, setAuthAccess } from "@/lib/authStorage";
import { getMe } from "@/services/accountService";
import type React from "react";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { MotionConfig, motion, useReducedMotion } from "framer-motion";
import {
  LayoutDashboard,
  FolderKanban,
  Library,
  ChartNoAxesCombined,
  UserRound,
  Settings,
  Sparkles,
  Moon,
  Sun,
} from "lucide-react";
import { Dashboard } from "../features/dashboard/Dashboard";
import {
  Projects,
  type OpenProjectOptions,
} from "../features/projects/Projects";
import { Documents } from "../features/library/Library";
import { AccountSettings } from "../features/account/AccountSettings";
import { SettingsPage } from "../features/settings/SettingsPage";
import { LogoutButton } from "../features/auth/LogoutButton";
import {
  appPagePaths,
  locationForPath,
  projectPath,
  type AppPage,
  accountTabPaths,
  isProjectTab,
  newProjectPath,
  settingsTabPaths,
  type AccountTab,
  type SettingsTab,
  type ProjectSection,
} from "@/lib/appRoutes";
import { PageLoading } from "@/shared/PageLoading";
import { THEME_STORAGE_KEY } from "@/lib/theme";

const Analytics = lazy(() => import("../Analytics"));
type Page = AppPage;
const pageOrder = Object.keys(appPagePaths) as Page[];
// Each page has its own URL, so Back, Forward, refresh and links all work.
function showPagePath(target: Page) {
  if (window.location.pathname !== appPagePaths[target])
    window.history.pushState(null, "", appPagePaths[target]);
}
const mainNav = [
  ["Dashboard", LayoutDashboard],
  ["Projects", FolderKanban],
  ["Library", Library],
  ["Analytics", ChartNoAxesCombined],
] as const;
const utilityNav = [
  ["Account", UserRound],
  ["Settings", Settings],
] as const;
const activeIndicatorSpring = {
  type: "spring",
  stiffness: 440,
  damping: 34,
} as const;

function NavRail({
  items,
  page,
  setPage,
  layout,
  children,
}: {
  items: readonly (readonly [string, React.ElementType])[];
  page: Page;
  setPage: (p: Page) => void;
  layout: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5 rounded-[28px] border border-black/[.05] bg-white p-1.5 shadow-[0_14px_40px_rgba(30,28,25,.10)]">
      {items.map(([name, Icon]) => (
        <button
          aria-label={name}
          onClick={() => setPage(name as Page)}
          className={`tip relative grid size-10 place-items-center rounded-full transition-colors ${page === name || (page === "Completed projects" && name === "Projects") ? "text-white" : "text-neutral-700 hover:bg-neutral-100"}`}
          key={name}
        >
          {(page === name ||
            (page === "Completed projects" && name === "Projects")) && (
            <motion.i
              layoutId={layout}
              className="absolute inset-0 rounded-full bg-neutral-950"
              transition={activeIndicatorSpring}
            />
          )}
          <Icon className="relative z-10 size-[17px]" strokeWidth={1.8} />
          <span className="tooltip">{name}</span>
        </button>
      ))}
      {children}
    </div>
  );
}
export function App() {
  // The signed-in person's role and permissions, from v2 `/me`.
  const [access, setAccess] = useState(
    () => getAuthAccess() ?? { role: "", permissions: [] as string[] },
  );
  // A role an admin is previewing from Settings → Role permissions.
  const [previewRole, setPreviewRole] = useState<string | null>(null);
  useEffect(() => {
    // A changed role applies at once on the server: pick it up when the
    // person comes back to the tab.
    const refresh = () =>
      getMe()
        .then((me) => {
          const next = {
            role: me.role?.name ?? "",
            permissions: me.permissions,
          };
          setAuthAccess(next);
          setAccess(next);
        })
        .catch(() => {});
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, []);
  const role = previewRole ?? access.role;
  const [page, setPage] = useState<Page>(
    () => locationForPath(window.location.pathname)?.page ?? "Dashboard",
  );
  // The project in the URL (/projects/{id}[/{section}]).
  const [openProject, setOpenProject] = useState<{
    id: string;
    section?: ProjectSection;
  } | null>(() => {
    const location = locationForPath(window.location.pathname);
    return location?.projectId
      ? { id: location.projectId, section: location.projectSection }
      : null;
  });
  // The New project screen (/projects/new).
  const [newProject, setNewProject] = useState(
    () => locationForPath(window.location.pathname)?.newProject ?? false,
  );
  const showNewProject = () => {
    if (newProject) return;
    window.history.pushState(
      { appBack: window.location.pathname },
      "",
      newProjectPath,
    );
    changePage(() => {
      setOpenProject(null);
      setNewProject(true);
      setPage("Projects");
    });
  };
  const closeNewProject = () => {
    // Back to the screen it was opened from, without growing the history.
    if (window.history.state?.appBack === appPagePaths.Projects) {
      window.history.back();
      return;
    }
    window.history.pushState(null, "", appPagePaths.Projects);
    changePage(() => setNewProject(false), "back");
  };
  // The Account tab in the URL (/account[/{tab}]).
  const [accountTab, setAccountTab] = useState<AccountTab>(
    () => locationForPath(window.location.pathname)?.accountTab ?? "Profile",
  );
  const showAccountTab = (tab: AccountTab) => {
    if (tab === accountTab) return;
    window.history.pushState(null, "", accountTabPaths[tab]);
    setAccountTab(tab);
  };
  // The Settings tab in the URL (/settings[/{tab}]).
  const [settingsTab, setSettingsTab] = useState<SettingsTab>(
    () =>
      locationForPath(window.location.pathname)?.settingsTab ??
      "Members & roles",
  );
  const showSettingsTab = (tab: SettingsTab) => {
    if (tab === settingsTab) return;
    window.history.pushState(null, "", settingsTabPaths[tab]);
    setSettingsTab(tab);
  };
  // A project opened from the list remembers, in each of its history entries,
  // how many steps Back the list is (listDepth), so closing it can go Back to
  // that list instead of adding a new history entry.
  const listDepth = (): number => {
    const depth = window.history.state?.listDepth;
    return Number.isInteger(depth) && depth > 0 ? depth : 0;
  };
  const navigate = (target: Page) => {
    showPagePath(target);
    changePage(
      () => {
        setOpenProject(null);
        setNewProject(false);
        setAccountTab("Profile");
        setSettingsTab("Members & roles");
        setPage(target);
      },
      pageOrder.indexOf(target) < pageOrder.indexOf(page) ? "back" : "forward",
      target === page && !openProject && !newProject,
    );
  };
  const showProjectSection = (section: ProjectSection | null) => {
    if (!openProject || (openProject.section ?? null) === section) return;
    const from = window.location.pathname;
    const to = projectPath(openProject.id, section ?? undefined);
    // Going back up to the screen this one was opened from: use Back, so the
    // history does not grow. Each entry remembers where it was opened from.
    if (window.history.state?.appBack === to) {
      window.history.back(); // popstate shows that screen again
      return;
    }
    const depth = listDepth();
    window.history.pushState(
      depth ? { appBack: from, listDepth: depth + 1 } : { appBack: from },
      "",
      to,
    );
    changePage(
      () => setOpenProject({ ...openProject, section: section ?? undefined }),
      to.startsWith(from + "/") ? "forward" : "back",
      // Switching tabs keeps the page still; the tabs animate themselves.
      isProjectTab(openProject.section) && isProjectTab(section),
    );
  };
  const showProject = (
    id: string,
    {
      fromList = false,
      replace = false,
      summary = false,
    }: OpenProjectOptions & {
      summary?: boolean;
    } = {},
  ) => {
    const section = summary ? "summary" : undefined;
    // A new project replaces /projects/new, so Back does not reopen the form;
    // it keeps the way back to the list the form was opened from.
    const fromListBehind =
      replace && window.history.state?.appBack === appPagePaths.Projects;
    window.history[replace ? "replaceState" : "pushState"](
      fromList || fromListBehind ? { listDepth: 1 } : null,
      "",
      projectPath(id, section),
    );
    changePage(() => {
      setNewProject(false);
      setOpenProject({ id, section });
      if (page !== "Completed projects") setPage("Projects");
    });
  };
  const closeProject = () => {
    const depth = listDepth();
    if (depth) {
      window.history.go(-depth); // popstate shows the list again
      return;
    }
    const listPage = page === "Completed projects" ? page : "Projects";
    window.history.pushState(null, "", appPagePaths[listPage]);
    changePage(() => {
      setOpenProject(null);
      setPage(listPage);
    }, "back");
  };
  const current = useRef({ page, openProject, newProject });
  current.current = { page, openProject, newProject };
  useEffect(() => {
    const showUrlPage = () => {
      const location = locationForPath(window.location.pathname);
      if (!location) return;
      const from = current.current;
      // A project keeps the Completed view behind it when opened from there.
      const target =
        location.projectId && from.page === "Completed projects"
          ? from.page
          : location.page;
      const sameProject =
        Boolean(location.projectId) &&
        from.openProject?.id === location.projectId;
      const fromPath = from.openProject
        ? projectPath(from.openProject.id, from.openProject.section)
        : "";
      const here = window.location.pathname.replace(/\/+$/, "");
      // Leaving a project, or going up from a section, animates as Back.
      const closing =
        (Boolean(from.openProject) && !location.projectId) ||
        (sameProject && fromPath.startsWith(here + "/")) ||
        (from.newProject && !location.newProject);
      changePage(
        () => {
          setOpenProject(
            location.projectId
              ? { id: location.projectId, section: location.projectSection }
              : null,
          );
          setNewProject(location.newProject ?? false);
          setAccountTab(location.accountTab ?? "Profile");
          setSettingsTab(location.settingsTab ?? "Members & roles");
          setPage(target);
        },
        closing || pageOrder.indexOf(target) < pageOrder.indexOf(from.page)
          ? "back"
          : "forward",
        target === from.page &&
          from.newProject === (location.newProject ?? false) &&
          (from.openProject?.id ?? null) === (location.projectId ?? null) &&
          ((from.openProject?.section ?? null) ===
            (location.projectSection ?? null) ||
            (isProjectTab(from.openProject?.section) &&
              isProjectTab(location.projectSection))),
      );
    };
    window.addEventListener("popstate", showUrlPage);
    return () => window.removeEventListener("popstate", showUrlPage);
  }, []);
  useEffect(() => {
    // An open project sets its own title.
    if (openProject) return;
    document.title = newProject
      ? "New project · AutoTender AI"
      : page === "Account" && accountTab !== "Profile"
        ? `${accountTab} · Account · AutoTender AI`
        : page === "Settings" && settingsTab !== "Members & roles"
          ? `${settingsTab} · Settings · AutoTender AI`
          : `${page} · AutoTender AI`;
  }, [page, openProject, newProject, accountTab, settingsTab]);
  const [dark, setDark] = useState(
    () => localStorage.getItem(THEME_STORAGE_KEY) === "dark",
  );
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.setItem(THEME_STORAGE_KEY, dark ? "dark" : "light");
  }, [dark]);
  const permissions = previewRole
    ? (readPermissions()[previewRole] ?? [])
    : access.permissions;
  const canOpenSettings =
    permissions.includes("manageMembers") ||
    permissions.includes("manageRoles");
  const canOpenPage = (target: Page) => {
    switch (target) {
      case "Account":
        return true;
      case "Settings":
        return canOpenSettings;
      case "Library":
        return permissions.includes("viewDocuments");
      case "Analytics":
        return permissions.includes("viewAnalytics");
      default:
        return permissions.includes("viewProjects");
    }
  };
  return (
    <RoleAccess.Provider
      value={{
        role,
        permissions,
        preview: (name) => {
          setPreviewRole(name);
          navigate(
            readPermissions()[name]?.includes("viewProjects")
              ? "Projects"
              : "Account",
          );
        },
      }}
    >
      <MotionConfig reducedMotion="user">
        <div className="min-h-screen">
          <aside className="app-rail fixed left-5 top-0 z-50 flex h-screen w-12 flex-col items-center py-6">
            <div className="mb-8 grid size-11 place-items-center rounded-2xl bg-neutral-950 text-white shadow-xl">
              <Sparkles className="size-[18px]" />
            </div>
            <NavRail
              items={mainNav.filter(([name]) => canOpenPage(name))}
              page={page}
              setPage={navigate}
              layout="main-dot"
            />
            <div className="mt-auto">
              <NavRail
                items={utilityNav.filter(
                  ([name]) => name !== "Settings" || canOpenSettings,
                )}
                page={page}
                setPage={navigate}
                layout="utility-dot"
              >
                <LogoutButton />
              </NavRail>
            </div>
          </aside>
          <div className="app-content pl-[92px] pr-7" data-page={page}>
            <Header
              dark={dark}
              onToggleTheme={() => setDark((value) => !value)}
            />
            {previewRole && (
              <div className="app-frame mx-auto mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-200 bg-blue-50 p-3 text-sm text-neutral-900">
                <span>
                  Role preview: <b>{role}</b>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setPreviewRole(null);
                    navigate("Settings");
                  }}
                  className="rounded-lg bg-neutral-900 px-3 py-2 text-xs text-white"
                >
                  Exit role preview
                </button>
              </div>
            )}
            <main key={page} className="app-frame page-surface mx-auto pb-10">
              {page === "Dashboard" && canOpenPage(page) && (
                <Assistant key={role} focus="" />
              )}
              {!canOpenPage(page) ? (
                <p className="card p-5" role="status">
                  {previewRole
                    ? "This role cannot access this section."
                    : "You do not have access to this section. Ask a workspace admin."}
                </p>
              ) : page === "Dashboard" ? (
                <Dashboard
                  onOpenProjects={() => navigate("Projects")}
                  onOpenProject={(id) => {
                    showProject(id, { summary: true });
                  }}
                />
              ) : page === "Projects" || page === "Completed projects" ? (
                <Projects
                  archived={page === "Completed projects"}
                  projectId={openProject?.id}
                  newProject={newProject}
                  onOpenNewProject={showNewProject}
                  onCloseNewProject={closeNewProject}
                  projectSection={openProject?.section}
                  onOpenProjectSection={showProjectSection}
                  onOpenProject={showProject}
                  onCloseProject={closeProject}
                  onOpenDashboard={() => navigate("Dashboard")}
                  onArchive={() =>
                    navigate(
                      page === "Completed projects"
                        ? "Projects"
                        : "Completed projects",
                    )
                  }
                />
              ) : page === "Library" ? (
                <Documents />
              ) : page === "Analytics" ? (
                <Suspense fallback={<PageLoading label="Loading analytics…" />}>
                  <Analytics />
                </Suspense>
              ) : page === "Settings" ? (
                <SettingsPage tab={settingsTab} onTab={showSettingsTab} />
              ) : page === "Account" ? (
                <AccountSettings tab={accountTab} onTab={showAccountTab} />
              ) : null}
            </main>
          </div>
        </div>
      </MotionConfig>
    </RoleAccess.Provider>
  );
}
function Header({
  dark,
  onToggleTheme,
}: {
  dark: boolean;
  onToggleTheme: () => void;
}) {
  const reducedMotion = useReducedMotion();
  return (
    <>
      <header className="app-frame mx-auto flex h-[82px] items-center">
        <div id="module-chat-launcher" />
        <div
          role="group"
          aria-label="Theme"
          className="inline-flex shrink-0 gap-1.5 rounded-[28px] border border-black/[.05] bg-white p-1.5 shadow-sm"
        >
          {[
            { label: "Light mode", icon: Sun, active: !dark },
            { label: "Dark mode", icon: Moon, active: dark },
          ].map(({ label, icon: Icon, active }) => (
            <button
              key={label}
              type="button"
              aria-label={label}
              title={label}
              aria-pressed={active}
              onClick={() => {
                if (!active) onToggleTheme();
              }}
              className={`relative grid size-10 place-items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${active ? "text-white" : "text-neutral-700 hover:bg-neutral-100"}`}
            >
              {active && (
                <motion.i
                  aria-hidden="true"
                  layoutId="theme-active-indicator"
                  className="absolute inset-0 rounded-full bg-neutral-950"
                  transition={
                    reducedMotion ? { duration: 0 } : activeIndicatorSpring
                  }
                />
              )}
              <Icon
                className="relative z-10 size-[17px]"
                strokeWidth={1.8}
                aria-hidden="true"
              />
            </button>
          ))}
        </div>
      </header>
    </>
  );
}
