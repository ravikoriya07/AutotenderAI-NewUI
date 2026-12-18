import { apiClient } from "@/lib/apiClient";

/** A workspace member, as v2 `/members` returns it. */
export type Member = {
  id: string;
  name: string;
  firstName: string;
  lastName: string;
  email: string;
  role: string;
  roleId: string;
  initials: string;
  isActive: boolean;
  mustChangePassword: boolean;
  lastLoginAt: string | null;
  createdAt: string;
};

/** What invite and reset-password return: show `message`, and the password
 * only when the e-mail could not be sent (it is shown once). */
export type PasswordNotice = {
  message: string;
  emailSent: boolean;
  temporaryPassword: string | null;
};

const str = (v: unknown) => (typeof v === "string" ? v : "");
const obj = (data: unknown) =>
  data && typeof data === "object" ? (data as Record<string, unknown>) : {};

function toMember(data: unknown): Member {
  const o = obj(data);
  return {
    id: str(o.id),
    name: str(o.name),
    firstName: str(o.firstName),
    lastName: str(o.lastName),
    email: str(o.email),
    role: str(o.role),
    roleId: str(o.roleId),
    initials: str(o.initials),
    isActive: o.isActive !== false,
    mustChangePassword: o.mustChangePassword === true,
    lastLoginAt: typeof o.lastLoginAt === "string" ? o.lastLoginAt : null,
    createdAt: str(o.createdAt),
  };
}

function toNotice(data: unknown): PasswordNotice {
  const o = obj(data);
  return {
    message: str(o.message),
    emailSent: o.emailSent === true,
    temporaryPassword:
      typeof o.temporaryPassword === "string" && o.temporaryPassword
        ? o.temporaryPassword
        : null,
  };
}

/** Oldest first, for the signed-in user's company. */
export async function listMembers(): Promise<Member[]> {
  const { data } = await apiClient.get<unknown>("/members");
  const list = obj(data).members;
  return Array.isArray(list) ? list.map(toMember) : [];
}

export async function inviteMember(input: {
  email: string;
  role: string;
}): Promise<{ member: Member } & PasswordNotice> {
  const { data } = await apiClient.post<unknown>("/members", input);
  return { member: toMember(obj(data).member), ...toNotice(data) };
}

/** Change the role (by name) or block / unblock the member. */
export async function updateMember(
  id: string,
  patch: { role?: string; isActive?: boolean },
): Promise<Member> {
  const { data } = await apiClient.patch<unknown>(
    `/members/${encodeURIComponent(id)}`,
    patch,
  );
  return toMember(data);
}

export async function resetMemberPassword(id: string): Promise<PasswordNotice> {
  const { data } = await apiClient.post<unknown>(
    `/members/${encodeURIComponent(id)}/reset-password`,
  );
  return toNotice(data);
}

/** Returns the server's sentence for a toast. */
export async function removeMember(id: string): Promise<string> {
  const { data } = await apiClient.delete<unknown>(
    `/members/${encodeURIComponent(id)}`,
  );
  return str(obj(data).message);
}
