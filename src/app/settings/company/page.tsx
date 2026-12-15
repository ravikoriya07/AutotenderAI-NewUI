import type { Metadata } from "next";
import { ClientApp } from "../../ClientApp";

export const metadata: Metadata = {
  title: "Company · Settings · AutoTender AI",
};

export default function Page() {
  return <ClientApp />;
}
