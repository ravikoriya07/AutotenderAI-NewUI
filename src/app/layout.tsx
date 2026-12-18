import type { Metadata } from "next";
import "../index.css";
import { AuthGate } from "@/features/auth/AuthGate";
import { THEME_SCRIPT } from "@/lib/theme";
import { ToastHost } from "@/shared/ToastHost";

export const metadata: Metadata = {
  title: "AutoTender AI",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    // The theme script adds "dark" before React loads, so the class differs.
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        <AuthGate>{children}</AuthGate>
        <ToastHost />
      </body>
    </html>
  );
}
