import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createClient } from "@/utils/supabase/server";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  let destination = "/login";
  if (code) {
    const supabase = createClient(await cookies());
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) destination = "/onboarding";
  }
  return NextResponse.redirect(new URL(destination, url.origin), {
    headers: { "Cache-Control": "private, no-store" },
  });
}
