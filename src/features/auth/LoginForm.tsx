"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import axios from "axios";
import {
  loginSchema,
  type LoginFormValues,
} from "@/lib/validations/loginSchema";
import { loginUser } from "@/services/authService";
import { setAuthAccess, setAuthSession } from "@/lib/authStorage";
import { getApiErrorDetailMessage } from "@/lib/apiErrorMessage";
import { authPath, safeReturnPath } from "@/lib/appRoutes";
import { AuthField, AuthNotice } from "./AuthField";
import { AuthSubmit } from "./AuthSubmit";

// Same messages as the live app's LoginForm.
function getLoginErrorMessage(err: unknown): string {
  if (err instanceof Error) {
    if (
      err.message === "Invalid login response" ||
      err.message === "Login response missing token"
    ) {
      return "Login failed. Unexpected response from server.";
    }
  }
  // No response at all: the server is down or the connection dropped.
  if (axios.isAxiosError(err) && !err.response)
    return "Could not reach the server. Check your connection and try again.";
  const fallback =
    axios.isAxiosError(err) && err.response?.status === 401
      ? "Incorrect e-mail or password."
      : "Login failed. Please try again.";
  return getApiErrorDetailMessage(err, fallback);
}

export function LoginForm({
  registered,
  passwordReset = false,
  next,
}: {
  registered: boolean;
  /** Arrived from the reset-password page after a successful reset. */
  passwordReset?: boolean;
  next?: string;
}) {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  async function onSubmit(values: LoginFormValues) {
    setFormError(null);
    try {
      const { token, name, email, mustChangePassword, role, permissions } =
        await loginUser({
          email: values.email,
          password: values.password,
        });
      setAuthSession(token, name, email, mustChangePassword);
      setAuthAccess({ role, permissions });
      // A temporary password must be replaced before anything else works.
      router.replace(
        mustChangePassword
          ? authPath("/set-password", next)
          : (safeReturnPath(next) ?? "/dashboard"),
      );
    } catch (err) {
      setFormError(getLoginErrorMessage(err));
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      {formError ? (
        <AuthNotice tone="error">{formError}</AuthNotice>
      ) : passwordReset ? (
        <AuthNotice tone="success">
          Your password was changed. You can now sign in.
        </AuthNotice>
      ) : (
        registered && (
          <AuthNotice tone="success">
            Account created. You can sign in now.
          </AuthNotice>
        )
      )}
      <AuthField
        label="Email"
        type="email"
        placeholder="you@company.com"
        autoComplete="email"
        error={errors.email?.message}
        {...register("email")}
      />
      <AuthField
        label="Password"
        type="password"
        placeholder="••••••••"
        autoComplete="current-password"
        error={errors.password?.message}
        {...register("password")}
      />
      <p className="-mt-1.5 mb-3.5 text-right text-[10px]">
        <Link href="/forgot-password" className="font-semibold text-blue-600">
          Forgot password?
        </Link>
      </p>
      <AuthSubmit
        pending={isSubmitting}
        label="Log in"
        pendingLabel="Signing in…"
      />
      {/* Register is hidden for now: v2 has no sign-up, an admin adds members. */}
    </form>
  );
}
