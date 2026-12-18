"use client";

import { useEffect, useLayoutEffect, useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AppLoading } from "@/shared/PageLoading";
import {
  clearAuthSession,
  getAuthToken,
  setAuthAccess,
  setMustChangePassword,
} from "@/lib/authStorage";
import { verifyToken } from "@/services/authService";
import { isUnauthorizedApiError } from "@/lib/apiErrorMessage";
import {
  authPath,
  PUBLIC_AUTH_PATHS,
  RESET_PASSWORD_PATH,
  safeReturnPath,
} from "@/lib/appRoutes";
import { applySavedTheme } from "@/lib/theme";

/** Signed in with a temporary password: only this page is open (v2). */
const SET_PASSWORD = "/set-password";

type AuthGateProps = {
  children: React.ReactNode;
};

export function AuthGate({ children }: AuthGateProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [checking, setChecking] = useState(true);
  // The server could not be reached (not a bad session): keep the session
  // and offer to try again instead of signing the person out.
  const [unreachable, setUnreachable] = useState(false);
  const [attempt, setAttempt] = useState(0);

  // The <head> script sets the theme on a page load. React resets <html> on
  // its development remount, so set it again before paint.
  useLayoutEffect(applySavedTheme, []);

  const onSetPassword = pathname === SET_PASSWORD;
  const onResetPassword = pathname === RESET_PASSWORD_PATH;
  const isPublicRoute = useMemo(() => {
    if (!pathname) return false;
    return PUBLIC_AUTH_PATHS.has(pathname);
  }, [pathname]);

  useEffect(() => {
    let cancelled = false;

    async function run() {
      const token = getAuthToken();
      setChecking(true);
      setUnreachable(false);
      // A reset link may be opened in a browser where someone is signed in:
      // show it anyway, the reset ends that session on the server.
      if (onResetPassword) {
        if (!cancelled) setChecking(false);
        return;
      }
      if (isPublicRoute) {
        if (!token) {
          if (!cancelled) setChecking(false);
          return;
        }
        try {
          const me = await verifyToken(token);
          if (cancelled) return;
          // Live app opens /projects; the client UI starts at its dashboard,
          // or returns to the page the person was trying to open.
          const next = new URLSearchParams(window.location.search).get("next");
          router.replace(
            me.mustChangePassword
              ? authPath(SET_PASSWORD, next)
              : (safeReturnPath(next) ?? "/dashboard"),
          );
        } catch (err) {
          // Only a rejected session is cleared; the login form shows anyway.
          if (isUnauthorizedApiError(err)) clearAuthSession();
          if (!cancelled) setChecking(false);
        }
        return;
      }

      if (!token) {
        clearAuthSession();
        router.replace(authPath("/login", window.location.pathname));
        // Keep loader until navigation — avoid mounting protected pages without auth.
        return;
      }

      try {
        const me = await verifyToken(token);
        if (cancelled) return;
        setMustChangePassword(me.mustChangePassword);
        // What this person may see comes from the server on every check.
        setAuthAccess({ role: me.role, permissions: me.permissions });
        const path = window.location.pathname;
        if (me.mustChangePassword && path !== SET_PASSWORD) {
          router.replace(authPath(SET_PASSWORD, path));
          return;
        }
        if (!me.mustChangePassword && path === SET_PASSWORD) {
          const next = new URLSearchParams(window.location.search).get("next");
          router.replace(safeReturnPath(next) ?? "/dashboard");
          return;
        }
        setChecking(false);
      } catch (err) {
        if (cancelled) return;
        if (!isUnauthorizedApiError(err)) {
          setUnreachable(true);
          setChecking(false);
          return;
        }
        clearAuthSession();
        router.replace(authPath("/login", window.location.pathname));
        return;
      }
    }

    void run();
    return () => {
      cancelled = true;
    };
    // Re-check when moving between the app and /set-password too, so the
    // loader does not stay up after a redirect between them.
  }, [isPublicRoute, onSetPassword, onResetPassword, router, attempt]);

  if (checking) {
    return <AppLoading label="Checking your session" />;
  }

  if (unreachable) {
    return (
      <div className="flex min-h-screen items-center justify-center px-6">
        <div className="card w-full max-w-sm p-6 text-center" role="alert">
          <p className="m-0 text-sm font-semibold">
            Could not reach AutoTender.
          </p>
          <p className="mb-4 mt-1 text-xs text-neutral-500">
            Check your connection and try again. You are still signed in.
          </p>
          <button
            type="button"
            onClick={() => setAttempt((n) => n + 1)}
            className="rounded-xl bg-neutral-900 px-4 py-2 text-xs font-semibold text-white"
          >
            Try again
          </button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
