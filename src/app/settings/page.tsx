import type { Metadata } from "next";
import { ClientApp } from "../ClientApp";

export const metadata: Metadata = { title: "Settings · AutoTender AI" };

export default function Page() {
  return <ClientApp />;
}
