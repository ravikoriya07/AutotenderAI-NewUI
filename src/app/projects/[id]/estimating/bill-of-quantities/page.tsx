import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ClientApp } from "../../../../ClientApp";
import { isProjectId } from "@/lib/appRoutes";

export const metadata: Metadata = {
  title: "Bill of Quantities · AutoTender AI",
};

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!isProjectId(id)) notFound();
  return <ClientApp />;
}
