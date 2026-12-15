import type { Metadata } from "next";
import { AuthLayout } from "@/features/auth/AuthLayout";
import { LoginForm } from "@/features/auth/LoginForm";

export const metadata: Metadata = { title: "Log in · AutoTender AI" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ registered?: string }>;
}) {
  const { registered } = await searchParams;
  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to continue to your tender workspace."
    >
      <LoginForm registered={registered === "1"} />
    </AuthLayout>
  );
}
