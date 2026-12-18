import type { Metadata } from "next";
import { AuthLayout } from "@/features/auth/AuthLayout";
import { ResetPasswordForm } from "@/features/auth/ResetPasswordForm";

export const metadata: Metadata = {
  title: "Choose a new password · AutoTender AI",
  // The token is in this page's address: never send it to another site.
  referrer: "no-referrer",
};

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  const { token } = await searchParams;
  return (
    <AuthLayout
      title="Choose a new password"
      subtitle="Set the password you will use to sign in from now on."
    >
      <ResetPasswordForm token={typeof token === "string" ? token : ""} />
    </AuthLayout>
  );
}
