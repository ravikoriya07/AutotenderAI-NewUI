import { NextResponse, type NextRequest } from "next/server";
import { isProjectId } from "@/lib/appRoutes";

// Reject malformed project ids before rendering, so they get a real 404 status.
// Unknown sections (/projects/{id}/{section}) have no route, so they 404 too.
export function proxy(request: NextRequest) {
  // A real id never needs %-encoding, so the raw segment is checked as is.
  const [, , segment = "", ...rest] = request.nextUrl.pathname.split("/");
  const page = segment === "completed" || segment === "new";
  if (page ? rest.length === 0 : isProjectId(segment))
    return NextResponse.next();
  return NextResponse.rewrite(new URL("/__not-found", request.url));
}

export const config = {
  matcher: "/projects/:id/:path*",
};
