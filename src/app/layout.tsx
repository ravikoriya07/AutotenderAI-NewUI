import type { Metadata, Viewport } from "next";
import { DM_Sans, Manrope } from "next/font/google";
import "./globals.css";
import { SidebarProvider } from "@/contexts/SidebarContext";
import { AppProviders } from "@/app/AppProviders";
import { ToastProvider } from "@/components/ToastProvider";
import { GlobalLoader } from "@/components/GlobalLoader";
import { AuthGate } from "@/components/AuthGate";

/* Client UI fonts: DM Sans for text, Manrope for `font-display` headings. */
const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
  display: "swap",
});
const manrope = Manrope({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-display",
  display: "swap",
});

export const metadata: Metadata = {
  title: "AutotenderAI",
  description: "AI SaaS Dashboard",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${dmSans.variable} ${manrope.variable} font-sans`}>
        <SidebarProvider>
          <AppProviders>
            <AuthGate>{children}</AuthGate>
          </AppProviders>
        </SidebarProvider>
        <GlobalLoader />
        <ToastProvider />
      </body>
    </html>
  );
}
