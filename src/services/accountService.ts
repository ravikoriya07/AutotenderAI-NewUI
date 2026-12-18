import { apiClient } from "@/lib/apiClient";

/** The signed-in user, as v2 `GET /me` returns it. */
export type Me = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  name: string;
  initials: string;
  phone: string;
  jobTitle: string;
  location: string;
  bio: string;
  role: { id: string; name: string } | null;
  company: { id: string; name: string } | null;
  permissions: string[];
  mustChangePassword: boolean;
};

/** Fields `PATCH /me` accepts. E-mail is owned by an admin and is rejected. */
export type ProfilePatch = Partial<
  Pick<Me, "firstName" | "lastName" | "phone" | "jobTitle" | "location" | "bio">
>;

export type MyNotifications = {
  deadlines: boolean;
  mentions: boolean;
  digests: boolean;
  product: boolean;
};

const str = (v: unknown) => (typeof v === "string" ? v : "");
const ref = (v: unknown) =>
  v && typeof v === "object"
    ? {
        id: str((v as Record<string, unknown>).id),
        name: str((v as Record<string, unknown>).name),
      }
    : null;

export function toMe(data: unknown): Me {
  const o =
    data && typeof data === "object" ? (data as Record<string, unknown>) : {};
  return {
    id: str(o.id),
    email: str(o.email),
    firstName: str(o.firstName),
    lastName: str(o.lastName),
    name: str(o.name),
    initials: str(o.initials),
    phone: str(o.phone),
    jobTitle: str(o.jobTitle),
    location: str(o.location),
    bio: str(o.bio),
    role: ref(o.role),
    company: ref(o.company),
    permissions: Array.isArray(o.permissions)
      ? o.permissions.filter((p): p is string => typeof p === "string")
      : [],
    mustChangePassword: o.mustChangePassword === true,
  };
}

export async function getMe(): Promise<Me> {
  const { data } = await apiClient.get<unknown>("/me");
  return toMe(data);
}

/** Sends only the changed fields; returns the updated user. */
export async function updateMe(patch: ProfilePatch): Promise<Me> {
  const { data } = await apiClient.patch<unknown>("/me", patch);
  return toMe(data);
}

function toNotifications(data: unknown): MyNotifications {
  const o =
    data && typeof data === "object" ? (data as Record<string, unknown>) : {};
  return {
    deadlines: o.deadlines === true,
    mentions: o.mentions === true,
    digests: o.digests === true,
    product: o.product === true,
  };
}

export async function getMyNotifications(): Promise<MyNotifications> {
  const { data } = await apiClient.get<unknown>("/me/notifications");
  return toNotifications(data);
}

/** `PUT` needs all four keys; returns what was saved. */
export async function saveMyNotifications(
  value: MyNotifications,
): Promise<MyNotifications> {
  const { data } = await apiClient.put<unknown>("/me/notifications", value);
  return toNotifications(data);
}
