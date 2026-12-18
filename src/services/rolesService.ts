import { apiClient } from "@/lib/apiClient";

/** A role card, as v2 `GET /roles` returns it (only what is used so far). */
export type RoleSummary = {
  id: string;
  name: string;
  description: string;
  isSystem: boolean;
  memberCount: number;
};

/** Built-in roles first, then custom roles A–Z. */
export async function listRoles(): Promise<RoleSummary[]> {
  const { data } = await apiClient.get<unknown>("/roles");
  if (!Array.isArray(data)) return [];
  return data.map((item) => {
    const o =
      item && typeof item === "object" ? (item as Record<string, unknown>) : {};
    return {
      id: typeof o.id === "string" ? o.id : "",
      name: typeof o.name === "string" ? o.name : "",
      description: typeof o.description === "string" ? o.description : "",
      isSystem: o.isSystem === true,
      memberCount: typeof o.memberCount === "number" ? o.memberCount : 0,
    };
  });
}
