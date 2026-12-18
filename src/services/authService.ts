import type { AxiosRequestConfig } from "axios";
import { apiClient } from "@/lib/apiClient";
import type { AuthAccess } from "@/lib/authStorage";

type AuthRequestConfig = AxiosRequestConfig & {
  skipGlobalLoader?: boolean;
};

function parseLoginResponse(data: unknown): LoginResult {
  if (!data || typeof data !== "object") {
    throw new Error("Invalid login response");
  }
  const o = data as Record<string, unknown>;
  const nestedUser =
    o.user && typeof o.user === "object"
      ? (o.user as Record<string, unknown>)
      : null;
  const token =
    (typeof o.access_token === "string" && o.access_token) ||
    (typeof o.token === "string" && o.token) ||
    (typeof o.jwt === "string" && o.jwt) ||
    (typeof o.accessToken === "string" && o.accessToken) ||
    "";
  const name =
    (typeof o.name === "string" && o.name) ||
    (typeof o.display_name === "string" && o.display_name) ||
    (typeof o.full_name === "string" && o.full_name) ||
    (nestedUser && typeof nestedUser.name === "string" && nestedUser.name) ||
    (nestedUser &&
      typeof nestedUser.display_name === "string" &&
      nestedUser.display_name) ||
    (nestedUser &&
      typeof nestedUser.full_name === "string" &&
      nestedUser.full_name) ||
    "";
  const email =
    (typeof o.email === "string" && o.email) ||
    (typeof o.user_email === "string" && o.user_email) ||
    (typeof o.userEmail === "string" && o.userEmail) ||
    (nestedUser && typeof nestedUser.email === "string" && nestedUser.email) ||
    "";
  if (!token) {
    throw new Error("Login response missing token");
  }
  const mustChangePassword = nestedUser?.mustChangePassword === true;
  return { token, name, email, mustChangePassword, ...readAccess(nestedUser) };
}

/** v2 user object → role name and permission keys. */
function readAccess(user: Record<string, unknown> | null): AuthAccess {
  const role =
    user?.role && typeof user.role === "object"
      ? (user.role as Record<string, unknown>).name
      : null;
  return {
    role: typeof role === "string" ? role : "",
    permissions: Array.isArray(user?.permissions)
      ? user.permissions.filter((k): k is string => typeof k === "string")
      : [],
  };
}

export type LoginPayload = {
  email: string;
  password: string;
};

export type LoginResult = {
  token: string;
  name: string;
  email: string;
  /** v2: signed in with a temporary password that must be changed first. */
  mustChangePassword: boolean;
  /** v2: role name. */
  role: string;
  /** v2: permission keys, for showing or hiding parts of the app. */
  permissions: string[];
};

/** v2: `POST /auth/login` with the e-mail address. */
export async function loginUser(payload: LoginPayload): Promise<LoginResult> {
  const config: AuthRequestConfig = { skipGlobalLoader: true };
  const { data } = await apiClient.post<unknown>(
    "/auth/login",
    {
      email: payload.email.trim(),
      password: payload.password,
    },
    config
  );
  return parseLoginResponse(data);
}

export type RegisterPayload = {
  username: string;
  name: string;
  email: string;
  password: string;
};

export async function registerUser(payload: RegisterPayload): Promise<unknown> {
  const config: AuthRequestConfig = { skipGlobalLoader: true };
  const { data } = await apiClient.post<unknown>("/register", {
    username: payload.username.trim(),
    name: payload.name.trim(),
    email: payload.email.trim(),
    password: payload.password,
  }, config);
  return data;
}

/**
 * v2 has no logout or verify-token endpoint: sign-out only deletes the token,
 * and `GET /me` checks a stored token (401 when it is bad or expired).
 */
export async function verifyToken(
  token: string
): Promise<{ mustChangePassword: boolean } & AuthAccess> {
  const config: AuthRequestConfig = {
    skipGlobalLoader: true,
    headers: {
      Authorization: `Bearer ${token}`,
    },
  };
  const { data } = await apiClient.get<unknown>("/me", config);
  const me = data && typeof data === "object" ? (data as Record<string, unknown>) : {};
  return { mustChangePassword: me.mustChangePassword === true, ...readAccess(me) };
}

/**
 * v2 `POST /me/password`. Returns the new token: the server revokes every
 * older token for this user, so it must replace the stored one.
 */
export async function changePassword(
  currentPassword: string,
  newPassword: string
): Promise<string> {
  const config: AuthRequestConfig = { skipGlobalLoader: true };
  const { data } = await apiClient.post<unknown>(
    "/me/password",
    { currentPassword, newPassword },
    config
  );
  const o = data && typeof data === "object" ? (data as Record<string, unknown>) : {};
  if (typeof o.accessToken !== "string" || !o.accessToken) {
    throw new Error("Password response missing token");
  }
  return o.accessToken;
}

export type PasswordResetRequest = {
  /** Same text for every e-mail, so nobody can tell who has an account. */
  message: string;
  /** Only for backend test accounts while e-mail is off; null otherwise. */
  resetLink: string | null;
};

/** v2 `POST /auth/forgot-password`: e-mails a one-time link (30 minutes). */
export async function requestPasswordReset(
  email: string
): Promise<PasswordResetRequest> {
  const config: AuthRequestConfig = { skipGlobalLoader: true };
  const { data } = await apiClient.post<unknown>(
    "/auth/forgot-password",
    { email: email.trim() },
    config
  );
  const o = data && typeof data === "object" ? (data as Record<string, unknown>) : {};
  return {
    message:
      typeof o.message === "string" && o.message
        ? o.message
        : "If that e-mail belongs to an account, a password reset link has been sent to it.",
    resetLink: typeof o.resetLink === "string" && o.resetLink ? o.resetLink : null,
  };
}

/**
 * v2 `POST /auth/reset-password` with the token from the e-mailed link. It
 * does not sign in; every older session of that person stops working.
 */
export async function resetPassword(
  token: string,
  newPassword: string
): Promise<void> {
  const config: AuthRequestConfig = { skipGlobalLoader: true };
  await apiClient.post("/auth/reset-password", { token, newPassword }, config);
}
