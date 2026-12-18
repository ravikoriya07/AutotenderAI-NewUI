import { z } from "zod";
import { loginSchema } from "./loginSchema";

/** Forgot password asks only for the e-mail, checked like on the login form. */
export const forgotPasswordSchema = loginSchema.pick({ email: true });

export type ForgotPasswordFormValues = z.infer<typeof forgotPasswordSchema>;
