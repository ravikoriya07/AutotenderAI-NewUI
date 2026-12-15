import type { Metadata } from "next";
import { ClientApp } from "../ClientApp";

export const metadata: Metadata = { title: "Library · AutoTender AI" };

export default function Page() {
  return <ClientApp />;
}
