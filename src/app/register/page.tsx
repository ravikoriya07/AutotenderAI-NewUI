import type { Metadata } from "next";
import { AuthLayout } from "@/features/auth/AuthLayout";
import { RegisterForm } from "@/features/auth/RegisterForm";

export const metadata: Metadata = { title: "Create account · AutoTender AI" };

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const { next } = await searchParams;
  return (
    <AuthLayout
      title="Create your account"
      subtitle="Set up access to your tender workspace."
    >
      <RegisterForm next={typeof next === "string" ? next : undefined} />
    </AuthLayout>
  );
}
