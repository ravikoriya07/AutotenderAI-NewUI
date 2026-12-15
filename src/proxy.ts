import { NextResponse, type NextRequest } from "next/server";
import { isProjectId } from "@/lib/appRoutes";

// Reject malformed project ids before rendering, so they get a real 404 status.
export function proxy(request: NextRequest) {
  // A real id never needs %-encoding, so the raw segment is checked as is.
  const segment = request.nextUrl.pathname.split("/")[2] ?? "";
  if (segment === "completed" || isProjectId(segment))
    return NextResponse.next();
  return NextResponse.rewrite(new URL("/__not-found", request.url));
}

export const config = {
  matcher: "/projects/:id",
};
