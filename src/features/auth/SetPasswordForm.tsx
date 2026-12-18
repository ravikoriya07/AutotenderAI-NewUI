"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  setPasswordSchema,
  type SetPasswordFormValues,
} from "@/lib/validations/setPasswordSchema";
import { changePassword } from "@/services/authService";
import {
  clearAuthSession,
  getAuthUserEmail,
  setAuthToken,
  setMustChangePassword,
} from "@/lib/authStorage";
import { getApiErrorDetailMessage } from "@/lib/apiErrorMessage";
import { safeReturnPath } from "@/lib/appRoutes";
import { AuthField, AuthNotice } from "./AuthField";
import { AuthSubmit } from "./AuthSubmit";

/** First sign-in with a temporary password: choose your own (v2 `POST /me/password`). */
export function SetPasswordForm({ next }: { next?: string }) {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const schema = useMemo(() => setPasswordSchema(getAuthUserEmail() ?? ""), []);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SetPasswordFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    },
  });

  async function onSubmit(values: SetPasswordFormValues) {
    setFormError(null);
    try {
      const token = await changePassword(
        values.currentPassword,
        values.newPassword,
      );
      // The old token stops working now.
      setAuthToken(token);
      setMustChangePassword(false);
      router.replace(safeReturnPath(next) ?? "/dashboard");
    } catch (err) {
      setFormError(
        getApiErrorDetailMessage(
          err,
          "Could not change your password. Please try again.",
        ),
      );
    }
  }

  function logOut() {
    clearAuthSession();
    router.replace("/login");
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      {formError && <AuthNotice tone="error">{formError}</AuthNotice>}
      <AuthField
        label="Temporary password"
        type="password"
        placeholder="••••••••"
        autoComplete="current-password"
        error={errors.currentPassword?.message}
        {...register("currentPassword")}
      />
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
        At least 10 characters, with a letter and a number. Not your e-mail
        address.
      </p>
      <AuthSubmit
        pending={isSubmitting}
        label="Save password"
        pendingLabel="Saving…"
      />
      <p className="mb-0 mt-[18px] text-center text-[11px] text-neutral-500">
        Not you?{" "}
        <button
          type="button"
          onClick={logOut}
          className="font-semibold text-blue-600"
        >
          Log out
        </button>
      </p>
    </form>
  );
}
