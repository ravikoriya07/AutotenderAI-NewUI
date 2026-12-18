import { z } from "zod";
import { newPasswordRule } from "./setPasswordSchema";

/** Reset link: only the new password twice (the link stands in for the old one). */
export const resetPasswordSchema = z
  .object({
    newPassword: newPasswordRule,
    confirmPassword: z.string().min(1, "Enter the new password again"),
  })
  .refine((v) => v.confirmPassword === v.newPassword, {
    path: ["confirmPassword"],
    message: "The passwords do not match",
  });

export type ResetPasswordFormValues = z.infer<typeof resetPasswordSchema>;
