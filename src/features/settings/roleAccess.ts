import { createContext, useContext } from "react";

export const groups = [
  {
    name: "Projects",
    items: [
      [
        "viewProjects",
        "Open projects",
        "Show the project list and basic overview.",
      ],
      [
        "createProjects",
        "Create projects",
        "Start a new tender from files or manually.",
      ],
      [
        "viewSummary",
        "View Tender Summary",
        "Read the full scope, budget and submission details.",
      ],
      [
        "editProjects",
        "Edit project details and status",
        "Change the information in Tender Summary.",
      ],
      [
        "changePriority",
        "Change priority",
        "Set a project to Urgent, High, Medium or Low.",
      ],
      [
        "viewUpdates",
        "View project updates",
        "Read notes and recent activity.",
      ],
      ["postUpdates", "Post project updates", "Add new project notes."],
    ],
  },
  {
    name: "Team",
    items: [
      [
        "viewTeam",
        "View project team",
        "See the people and roles assigned to a project.",
      ],
      [
        "manageTeams",
        "Manage project teams",
        "Add or remove participants and edit their project roles.",
      ],
    ],
  },
  {
    name: "Documents",
    items: [
      [
        "viewDocuments",
        "View tender documents",
        "Open and read attached tender documents.",
      ],
      [
        "manageDocuments",
        "Manage tender documents",
        "Attach files and update the required-document checklist.",
      ],
    ],
  },
  {
    name: "Tender work",
    items: [
      [
        "editBids",
        "Open Bid Writing",
        "Open Bid Studio and edit draft responses.",
      ],
      [
        "estimate",
        "Open Estimating",
        "Work with estimates, quantities and schedules.",
      ],
      [
        "viewContracts",
        "View Contract Review",
        "Read recorded contract terms and risks.",
      ],
      [
        "reviewContracts",
        "Edit contract reviews",
        "Add and update terms, notes and risk statuses.",
      ],
      ["viewSuppliers", "View Named Suppliers", "Read the supplier register."],
      [
        "manageSuppliers",
        "Manage named suppliers",
        "Add and update supplier details and statuses.",
      ],
    ],
  },
  {
    name: "Administration",
    items: [
      [
        "viewAnalytics",
        "View director analytics",
        "Read tender outcomes, pipeline and commercial metrics.",
      ],
      [
        "manageMembers",
        "Manage company members",
        "Open Company settings and update the workspace roster.",
      ],
      [
        "manageRoles",
        "Configure workspace roles",
        "Create roles and edit or remove custom roles.",
      ],
      [
        "manageIntegrations",
        "Manage integrations",
        "Open the connector directory and update preferences.",
      ],
    ],
  },
] as const;

export type Permission = (typeof groups)[number]["items"][number][0];
const allPermissions = groups.flatMap((group) =>
  group.items.map(([key]) => key),
);
export const defaults: Record<string, Permission[]> = {
  "Workspace owner": allPermissions,
  "Bid manager": [
    "viewProjects",
    "createProjects",
    "editProjects",
    "changePriority",
    "postUpdates",
    "manageTeams",
    "viewDocuments",
    "manageDocuments",
    "editBids",
    "estimate",
    "reviewContracts",
    "manageSuppliers",
  ],
  Estimator: ["viewProjects", "viewDocuments", "estimate"],
  Contributor: ["viewProjects", "viewDocuments", "manageDocuments", "editBids"],
  Viewer: ["viewProjects", "viewDocuments", "viewSummary"],
};
export const storageKey = "autotender-role-permissions-v3";
const prerequisites: Partial<Record<Permission, Permission>> = {
  createProjects: "viewProjects",
  viewSummary: "viewProjects",
  viewUpdates: "viewProjects",
  viewTeam: "viewProjects",
  changePriority: "viewProjects",
  editBids: "viewProjects",
  estimate: "viewProjects",
  viewContracts: "viewProjects",
  viewSuppliers: "viewProjects",
  editProjects: "viewSummary",
  manageTeams: "viewTeam",
  manageDocuments: "viewDocuments",
  reviewContracts: "viewContracts",
  manageSuppliers: "viewSuppliers",
  postUpdates: "viewUpdates",
};

function requires(permission: Permission, prerequisite: Permission): boolean {
  const parent = prerequisites[permission];
  return (
    parent !== undefined &&
    (parent === prerequisite || requires(parent, prerequisite))
  );
}

function withViewPermissions(keys: Permission[]) {
  return allPermissions.filter(
    (permission) =>
      keys.includes(permission) ||
      keys.some((key) => requires(key, permission)),
  );
}

export function togglePermission(
  keys: Permission[],
  permission: Permission,
  enabled: boolean,
): Permission[] {
  return enabled
    ? withViewPermissions([...keys, permission])
    : keys.filter((key) => key !== permission && !requires(key, permission));
}

for (const [name, keys] of Object.entries(defaults))
  defaults[name] = withViewPermissions(keys);

export function readPermissions(): Record<string, Permission[]> {
  try {
    const storedVersion = localStorage.getItem(storageKey);
    const previousVersion = localStorage.getItem(
      "autotender-role-permissions-v2",
    );
    const raw = JSON.parse(
      storedVersion ??
        previousVersion ??
        localStorage.getItem("autotender-role-permissions-v1") ??
        "{}",
    );
    return Object.fromEntries(
      [...new Set([...Object.keys(defaults), ...Object.keys(raw ?? {})])].map(
        (role) => {
          const fallback = Object.hasOwn(defaults, role) ? defaults[role] : [];
          const stored: unknown = raw?.[role];
          return [
            role,
            Array.isArray(stored)
              ? withViewPermissions(
                  allPermissions.filter(
                    (key) =>
                      stored.includes(key) ||
                      (!storedVersion &&
                        !previousVersion &&
                        stored.includes("editProjects") &&
                        (key === "changePriority" || key === "postUpdates")) ||
                      (role === "Workspace owner" &&
                        (key === "manageRoles" ||
                          (!storedVersion && key === "viewAnalytics"))),
                  ),
                )
              : fallback,
          ];
        },
      ),
    );
  } catch {
    return defaults;
  }
}

/**
 * What the app may show. `permissions` are the signed-in person's own (from
 * v2 `/me`), or a role's while an admin previews that role.
 */
export const RoleAccess = createContext<{
  role: string;
  permissions: readonly string[];
  preview: (role: string) => void;
}>({
  role: "Workspace owner",
  permissions: allPermissions,
  preview: (_role: string) => {},
});
export function useRoleAccess() {
  const { role, permissions, preview } = useContext(RoleAccess);
  return {
    role,
    preview,
    can: (permission: Permission) => permissions.includes(permission),
  };
}
