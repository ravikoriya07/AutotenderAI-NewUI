"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import axios from "axios";
import {
  resetPasswordSchema,
  type ResetPasswordFormValues,
} from "@/lib/validations/resetPasswordSchema";
import { resetPassword } from "@/services/authService";
import { clearAuthSession } from "@/lib/authStorage";
import { getApiErrorDetailMessage } from "@/lib/apiErrorMessage";
import { AuthField, AuthNotice } from "./AuthField";
import { AuthSubmit } from "./AuthSubmit";

const DEAD_LINK =
  "This reset link is invalid or has expired. Request a new one.";

/** v2 `POST /auth/reset-password`: the page the e-mailed link opens. */
export function ResetPasswordForm({ token }: { token: string }) {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  // Wrong, used or expired link: the form is no use, offer a new link.
  const [deadLink, setDeadLink] = useState<string | null>(
    token ? null : DEAD_LINK,
  );
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { newPassword: "", confirmPassword: "" },
  });

  async function onSubmit(values: ResetPasswordFormValues) {
    setFormError(null);
    try {
      await resetPassword(token, values.newPassword);
      // Every older session of this person has ended, this browser's too.
      clearAuthSession();
      router.replace("/login?reset=1");
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.status === 400) {
        setDeadLink(getApiErrorDetailMessage(err, DEAD_LINK));
        return;
      }
      // 422 (weak password) keeps the link: the person can try again here.
      setFormError(
        axios.isAxiosError(err) && !err.response
          ? "Could not reach the server. Check your connection and try again."
          : getApiErrorDetailMessage(
              err,
              "Could not change your password. Please try again.",
            ),
      );
    }
  }

  const backToLogin = (
    <p className="mb-0 mt-[18px] text-center text-[11px] text-neutral-500">
      <Link href="/login" className="font-semibold text-blue-600">
        Back to log in
      </Link>
    </p>
  );

  if (deadLink) {
    return (
      <div>
        <AuthNotice tone="error">{deadLink}</AuthNotice>
        <Link
          href="/forgot-password"
          className="flex w-full items-center justify-center rounded-xl bg-neutral-950 px-4 py-3 text-[11px] font-semibold text-white hover:bg-neutral-900"
        >
          Request a new link
        </Link>
        {backToLogin}
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      {formError && <AuthNotice tone="error">{formError}</AuthNotice>}
      <AuthField
        label="New password"
        type="password"
        placeholder="••••••••••"
        autoComplete="new-password"
        error={errors.newPassword?.message}
        {...register("newPassword")}
      />
      <AuthField
        label="Confirm new password"
        type="password"
        placeholder="••••••••••"
        autoComplete="new-password"
        error={errors.confirmPassword?.message}
        {...register("confirmPassword")}
      />
      <p className="mb-4 mt-0 text-[10px] text-neutral-500">
        At least 10 characters, with a letter and a number.
      </p>
      <AuthSubmit
        pending={isSubmitting}
        label="Save password"
        pendingLabel="Saving…"
      />
      {backToLogin}
    </form>
  );
}
