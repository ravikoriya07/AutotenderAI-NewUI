import type { Metadata } from "next";
import { ClientApp } from "../ClientApp";

export const metadata: Metadata = { title: "Account · AutoTender AI" };

export default function Page() {
  return <ClientApp />;
}
