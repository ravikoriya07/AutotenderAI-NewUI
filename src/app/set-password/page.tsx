import type { Metadata } from "next";
import { AuthLayout } from "@/features/auth/AuthLayout";
import { SetPasswordForm } from "@/features/auth/SetPasswordForm";

export const metadata: Metadata = {
  title: "Set a new password · AutoTender AI",
};

export default async function SetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const { next } = await searchParams;
  return (
    <AuthLayout
      title="Set a new password"
      subtitle="You signed in with a temporary password. Choose your own to continue."
    >
      <SetPasswordForm next={typeof next === "string" ? next : undefined} />
    </AuthLayout>
  );
}
