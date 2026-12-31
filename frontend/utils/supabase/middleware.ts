import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";
import { authUnavailableMessage, isAuthUnavailable } from "./auth-error";

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  const headers = new Headers({ "Cache-Control": "private, no-store" });
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(cookies, refreshHeaders) {
          Object.entries(refreshHeaders).forEach(([name, value]) => headers.set(name, value));
          cookies.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookies.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );

  const { data, error } = await supabase.auth.getClaims();
  if (isAuthUnavailable(error)) {
    return new NextResponse(authUnavailableMessage, { status: 503, headers });
  }
  if (error || !data?.claims?.sub) {
    const redirect = NextResponse.redirect(new URL("/login", request.url));
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
    response = redirect;
  }
  headers.forEach((value, name) => response.headers.set(name, value));
  return response;
}
