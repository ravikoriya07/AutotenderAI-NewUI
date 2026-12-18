"use client";

import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import axios from "axios";
import {
  forgotPasswordSchema,
  type ForgotPasswordFormValues,
} from "@/lib/validations/forgotPasswordSchema";
import {
  requestPasswordReset,
  type PasswordResetRequest,
} from "@/services/authService";
import { getApiErrorDetailMessage } from "@/lib/apiErrorMessage";
import { AuthField, AuthNotice } from "./AuthField";
import { AuthSubmit } from "./AuthSubmit";

/**
 * The server's link points at its own idea of the web app address; open the
 * same token on this app's /reset-password instead.
 */
function localResetPath(resetLink: string | null): string | null {
  if (!resetLink) return null;
  try {
    const token = new URL(resetLink).searchParams.get("token");
    return token ? `/reset-password?token=${encodeURIComponent(token)}` : null;
  } catch {
    return null;
  }
}

/** v2 `POST /auth/forgot-password`: ask for a reset link by e-mail. */
export function ForgotPasswordForm() {
  const [formError, setFormError] = useState<string | null>(null);
  const [sent, setSent] = useState<PasswordResetRequest | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });

  async function onSubmit(values: ForgotPasswordFormValues) {
    setFormError(null);
    try {
      setSent(await requestPasswordReset(values.email));
    } catch (err) {
      setFormError(
        axios.isAxiosError(err) && !err.response
          ? "Could not reach the server. Check your connection and try again."
          : getApiErrorDetailMessage(
              err,
              "Could not send the link. Please try again.",
            ),
      );
    }
  }

  const backToLogin = (
    <p className="mb-0 mt-[18px] text-center text-[11px] text-neutral-500">
      Remembered it?{" "}
      <Link href="/login" className="font-semibold text-blue-600">
        Back to log in
      </Link>
    </p>
  );

  if (sent) {
    const testLink = localResetPath(sent.resetLink);
    return (
      <div>
        <AuthNotice tone="success">{sent.message}</AuthNotice>
        <p className="mb-4 mt-0 text-[11px] text-neutral-500">
          The link works once and expires after 30 minutes. Asking again cancels
          the older link.
        </p>
        {testLink && (
          // Only backend test accounts get the link back while e-mail is off.
          <Link
            href={testLink}
            className="mb-3 flex w-full items-center justify-center rounded-xl border border-neutral-200 bg-white px-4 py-3 text-[11px] font-semibold text-neutral-900 hover:bg-neutral-50"
          >
            Open reset link (test account)
          </Link>
        )}
        <button
          type="button"
          onClick={() => setSent(null)}
          className="w-full rounded-xl px-4 py-2 text-[11px] font-semibold text-blue-600 hover:bg-neutral-50"
        >
          Send another link
        </button>
        {backToLogin}
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      {formError && <AuthNotice tone="error">{formError}</AuthNotice>}
      <AuthField
        label="Email"
        type="email"
        placeholder="you@company.com"
        autoComplete="email"
        error={errors.email?.message}
        {...register("email")}
      />
      <AuthSubmit
        pending={isSubmitting}
        label="Send reset link"
        pendingLabel="Sending…"
      />
      {backToLogin}
    </form>
  );
}
