import type { Metadata } from "next";
import { ClientApp } from "../../ClientApp";

export const metadata: Metadata = {
  title: "Notifications · Account · AutoTender AI",
};

export default function Page() {
  return <ClientApp />;
}
