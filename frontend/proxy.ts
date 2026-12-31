import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/utils/supabase/middleware";

export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  if (process.env.NODE_ENV !== "development" && /^\/(workshop|supabase)(\/|$)/.test(path)) {
    return new NextResponse(null, { status: 404 });
  }
  return updateSession(request);
}

export const config = {
  matcher: [
    "/onboarding/:path*", "/dashboard/:path*", "/profile/:path*",
    "/recent-foods/:path*", "/scan/:path*", "/vitamin-breakdown/:path*",
    "/workshop/:path*", "/supabase/:path*",
  ],
};
