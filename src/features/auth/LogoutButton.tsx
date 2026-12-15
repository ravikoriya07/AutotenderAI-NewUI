"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { logoutUser } from "@/services/authService";
import { clearAuthSession } from "@/lib/authStorage";

/** Rail button styled like the client UI's nav items; logout logic as in the live app. */
export function LogoutButton() {
  const router = useRouter();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  async function handleLogout() {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    try {
      await logoutUser();
    } catch {
      // The live app also clears the local session when the request fails.
    } finally {
      clearAuthSession();
      router.replace("/login");
    }
  }

  return (
    <button
      type="button"
      aria-label="Log out"
      onClick={() => void handleLogout()}
      disabled={isLoggingOut}
      className="tip relative grid size-10 place-items-center rounded-full text-neutral-700 transition-colors hover:bg-neutral-100"
    >
      <LogOut className="relative z-10 size-[17px]" strokeWidth={1.8} />
      <span className="tooltip">
        {isLoggingOut ? "Logging out…" : "Log out"}
      </span>
    </button>
  );
}
