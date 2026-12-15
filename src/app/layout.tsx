import type { Metadata } from "next";
import "../index.css";
import { AuthGate } from "@/features/auth/AuthGate";

export const metadata: Metadata = {
  title: "AutoTender AI",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <AuthGate>{children}</AuthGate>
      </body>
    </html>
  );
}
