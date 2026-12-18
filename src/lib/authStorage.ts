const TOKEN_KEY = "autotender_auth_token";
const NAME_KEY = "autotender_user_name";
const EMAIL_KEY = "autotender_user_email";
/** "1" while the user still signs in with a temporary password (v2). */
const MUST_CHANGE_KEY = "autotender_must_change_password";
/** The signed-in person's role name and permission keys, from v2 `/me`. */
const ACCESS_KEY = "autotender_access";

export type AuthAccess = { role: string; permissions: string[] };

export function setAuthSession(
  token: string,
  name: string,
  email: string = "",
  mustChangePassword: boolean = false
): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(NAME_KEY, name);
  localStorage.setItem(EMAIL_KEY, email);
  setMustChangePassword(mustChangePassword);
}

/** Keeps the stored display name in step after a profile change. */
export function setAuthUserName(name: string): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(NAME_KEY, name);
}

export function getMustChangePassword(): boolean {
  if (typeof window === "undefined") return false;
  return localStorage.getItem(MUST_CHANGE_KEY) === "1";
}

export function setMustChangePassword(value: boolean): void {
  if (typeof window === "undefined") return;
  if (value) localStorage.setItem(MUST_CHANGE_KEY, "1");
  else localStorage.removeItem(MUST_CHANGE_KEY);
}

/** Swaps in a new token (v2 revokes the old one after a password change). */
export function setAuthToken(token: string): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(TOKEN_KEY, token);
}

/** Stores what `/auth/login` or `GET /me` said this person may do. */
export function setAuthAccess(access: AuthAccess): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(ACCESS_KEY, JSON.stringify(access));
}

export function getAuthAccess(): AuthAccess | null {
  if (typeof window === "undefined") return null;
  try {
    const v: unknown = JSON.parse(localStorage.getItem(ACCESS_KEY) ?? "null");
    if (!v || typeof v !== "object") return null;
    const o = v as Record<string, unknown>;
    return {
      role: typeof o.role === "string" ? o.role : "",
      permissions: Array.isArray(o.permissions)
        ? o.permissions.filter((k): k is string => typeof k === "string")
        : [],
    };
  } catch {
    return null;
  }
}

export function getAuthToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}

export function getAuthUserName(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(NAME_KEY);
}

export function getAuthUserEmail(): string | null {
  if (typeof window === "undefined") return null;
  const v = localStorage.getItem(EMAIL_KEY);
  return v && v.length > 0 ? v : null;
}

export function clearAuthSession(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(NAME_KEY);
  localStorage.removeItem(EMAIL_KEY);
  localStorage.removeItem(MUST_CHANGE_KEY);
  localStorage.removeItem(ACCESS_KEY);
}
