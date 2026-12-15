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
import { setAuthSession } from "@/lib/authStorage";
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
  const fallback =
    axios.isAxiosError(err) && err.response?.status === 401
      ? "Invalid username or password."
      : "Login failed. Please try again.";
  return getApiErrorDetailMessage(err, fallback);
}

export function LoginForm({
  registered,
  next,
}: {
  registered: boolean;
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
    defaultValues: { username: "", password: "" },
  });

  async function onSubmit(values: LoginFormValues) {
    setFormError(null);
    try {
      const { token, name, email } = await loginUser({
        username: values.username,
        password: values.password,
      });
      setAuthSession(token, name, email);
      router.replace(safeReturnPath(next) ?? "/dashboard");
    } catch (err) {
      setFormError(getLoginErrorMessage(err));
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      {formError ? (
        <AuthNotice tone="error">{formError}</AuthNotice>
      ) : (
        registered && (
          <AuthNotice tone="success">
            Account created. You can sign in now.
          </AuthNotice>
        )
      )}
      <AuthField
        label="Username"
        type="text"
        placeholder="johndoe"
        autoComplete="username"
        error={errors.username?.message}
        {...register("username")}
      />
      <AuthField
        label="Password"
        type="password"
        placeholder="••••••••"
        autoComplete="current-password"
        error={errors.password?.message}
        {...register("password")}
      />
      <AuthSubmit
        pending={isSubmitting}
        label="Log in"
        pendingLabel="Signing in…"
      />
      <p className="mb-0 mt-[18px] text-center text-[11px] text-neutral-500">
        Don&apos;t have an account?{" "}
        <Link
          href={authPath("/register", next)}
          className="font-semibold text-blue-600"
        >
          Register
        </Link>
      </p>
    </form>
  );
}
