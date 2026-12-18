import { z } from "zod";

/** v2 rules for any new password: 10+ characters, at most 72 bytes, a letter and a number. */
export const newPasswordRule = z
  .string()
  .min(1, "Enter a new password")
  .min(10, "Use at least 10 characters")
  .refine(
    (v) => new TextEncoder().encode(v).length <= 72,
    "Use at most 72 characters",
  )
  .refine((v) => /\p{L}/u.test(v), "Include at least one letter")
  .refine((v) => /\d/.test(v), "Include at least one number");

/**
 * The v2 password rules, checked before sending: at least 10 characters, at
 * most 72 bytes, a letter and a number, not the e-mail, not the current one.
 */
export function setPasswordSchema(
  email: string,
  /** Which password the person types first: a temporary one or their current one. */
  kind: "temporary" | "current" = "temporary",
) {
  return z
    .object({
      currentPassword: z.string().min(1, `Enter your ${kind} password`),
      newPassword: newPasswordRule,
      confirmPassword: z.string().min(1, "Enter the new password again"),
    })
    .refine(
      (v) =>
        !email || v.newPassword.trim().toLowerCase() !== email.toLowerCase(),
      { path: ["newPassword"], message: "Do not use your e-mail address" },
    )
    .refine((v) => v.newPassword !== v.currentPassword, {
      path: ["newPassword"],
      message: `Choose a password different from the ${kind} one`,
    })
    .refine((v) => v.confirmPassword === v.newPassword, {
      path: ["confirmPassword"],
      message: "The passwords do not match",
    });
}

export type SetPasswordFormValues = z.infer<
  ReturnType<typeof setPasswordSchema>
>;
