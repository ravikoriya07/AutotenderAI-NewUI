"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import axios from "axios";
import {
  registerSchema,
  type RegisterFormValues,
} from "@/lib/validations/registerSchema";
import { registerUser } from "@/services/authService";
import { getApiErrorDetailMessage } from "@/lib/apiErrorMessage";
import { authPath } from "@/lib/appRoutes";
import { AuthField, AuthNotice } from "./AuthField";
import { AuthSubmit } from "./AuthSubmit";

// Same messages as the live app's RegisterForm.
function getRegisterErrorMessage(err: unknown): string {
  const fallback =
    axios.isAxiosError(err) && err.response?.status === 422
      ? "Could not register. Check your input."
      : "Registration failed. Please try again.";
  return getApiErrorDetailMessage(err, fallback);
}

export function RegisterForm({ next }: { next?: string }) {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      username: "",
      name: "",
      email: "",
      password: "",
      confirmPassword: "",
    },
  });

  async function onSubmit(values: RegisterFormValues) {
    setFormError(null);
    try {
      await registerUser({
        username: values.username,
        name: values.name,
        email: values.email,
        password: values.password,
      });
      router.push(authPath("/login", next, { registered: "1" }));
    } catch (err) {
      setFormError(getRegisterErrorMessage(err));
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      {formError && <AuthNotice tone="error">{formError}</AuthNotice>}
      <div className="grid gap-x-3 sm:grid-cols-2">
        <AuthField
          label="Username"
          type="text"
          placeholder="johndoe"
          autoComplete="username"
          error={errors.username?.message}
          {...register("username")}
        />
        <AuthField
          label="Full name"
          type="text"
          placeholder="John Doe"
          autoComplete="name"
          error={errors.name?.message}
          {...register("name")}
        />
      </div>
      <AuthField
        label="Email address"
        type="email"
        placeholder="john@company.co.uk"
        autoComplete="email"
        error={errors.email?.message}
        {...register("email")}
      />
      <AuthField
        label="Password"
        type="password"
        placeholder="At least 8 characters"
        autoComplete="new-password"
        error={errors.password?.message}
        {...register("password")}
      />
      <AuthField
        label="Confirm password"
        type="password"
        placeholder="Repeat password"
        autoComplete="new-password"
        error={errors.confirmPassword?.message}
        {...register("confirmPassword")}
      />
      <AuthSubmit
        pending={isSubmitting}
        label="Create account"
        pendingLabel="Creating account…"
      />
      <p className="mb-0 mt-[18px] text-center text-[11px] text-neutral-500">
        Already have an account?{" "}
        <Link
          href={authPath("/login", next)}
          className="font-semibold text-blue-600"
        >
          Log in
        </Link>
      </p>
    </form>
  );
}
