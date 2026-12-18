import { apiClient } from "@/lib/apiClient";

/** A role, as v2 `/roles` returns it. */
export type Role = {
  id: string;
  name: string;
  description: string;
  isSystem: boolean;
  /** Built-in roles only; `null` for custom roles. */
  defaultPermissions: string[] | null;
  permissions: string[];
  memberCount: number;
};

/** The permission catalogue from `GET /permissions`, for the checkbox dialog. */
export type PermissionCatalogue = {
  groups: {
    name: string;
    items: { key: string; label: string; detail: string }[];
  }[];
  /** Permission → the one it needs (e.g. editProjects → viewSummary). */
  prerequisites: Record<string, string>;
};

const str = (v: unknown) => (typeof v === "string" ? v : "");
const obj = (data: unknown) =>
  data && typeof data === "object" ? (data as Record<string, unknown>) : {};
const keys = (v: unknown) =>
  Array.isArray(v) ? v.filter((k): k is string => typeof k === "string") : [];

function toRole(data: unknown): Role {
  const o = obj(data);
  return {
    id: str(o.id),
    name: str(o.name),
    description: str(o.description),
    isSystem: o.isSystem === true,
    defaultPermissions: Array.isArray(o.defaultPermissions)
      ? keys(o.defaultPermissions)
      : null,
    permissions: keys(o.permissions),
    memberCount: typeof o.memberCount === "number" ? o.memberCount : 0,
  };
}

const rolePath = (id: string) => `/roles/${encodeURIComponent(id)}`;

/** Built-in roles first, then custom roles A–Z. */
export async function listRoles(): Promise<Role[]> {
  const { data } = await apiClient.get<unknown>("/roles");
  return Array.isArray(data) ? data.map(toRole) : [];
}

export async function getPermissionCatalogue(): Promise<PermissionCatalogue> {
  const { data } = await apiClient.get<unknown>("/permissions");
  const o = obj(data);
  const groups = Array.isArray(o.groups) ? o.groups : [];
  return {
    groups: groups.map((g) => {
      const group = obj(g);
      const items = Array.isArray(group.items) ? group.items : [];
      return {
        name: str(group.name),
        items: items.map((i) => {
          const item = obj(i);
          return {
            key: str(item.key),
            label: str(item.label),
            detail: str(item.detail),
          };
        }),
      };
    }),
    prerequisites: Object.fromEntries(
      Object.entries(obj(o.prerequisites)).filter(
        (e): e is [string, string] => typeof e[1] === "string",
      ),
    ),
  };
}

/** Send only the ticked keys; the server adds what they need. */
export async function createRole(input: {
  name: string;
  permissions: string[];
}): Promise<Role> {
  const { data } = await apiClient.post<unknown>("/roles", input);
  return toRole(data);
}

/** `permissions` is the full new list. */
export async function updateRolePermissions(
  id: string,
  permissions: string[],
): Promise<Role> {
  const { data } = await apiClient.patch<unknown>(rolePath(id), {
    permissions,
  });
  return toRole(data);
}

/** Built-in roles only. */
export async function restoreRoleDefaults(id: string): Promise<Role> {
  const { data } = await apiClient.post<unknown>(
    `${rolePath(id)}/restore-defaults`,
  );
  return toRole(data);
}

/** Custom roles nobody uses. Returns the server's sentence. */
export async function deleteRole(id: string): Promise<string> {
  const { data } = await apiClient.delete<unknown>(rolePath(id));
  return str(obj(data).message);
}
