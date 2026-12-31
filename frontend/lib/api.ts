import { createClient } from "@/utils/supabase/client";
import { authUnavailableMessage, isAuthUnavailable } from "@/utils/supabase/auth-error";

const base = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ?? "http://127.0.0.1:8000";

function requireLogin(): never {
  window.location.replace("/login");
  throw new Error("Please sign in again.");
}

/** Only send the access token to the configured API. FastAPI verifies it on each request. */
export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  if (!path.startsWith("/api/v1/")) throw new Error("Invalid API path.");
  const { data, error } = await createClient().auth.getSession();
  if (isAuthUnavailable(error)) throw new Error(authUnavailableMessage);
  const token = data.session?.access_token;
  if (error || !token) return requireLogin();

  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${token}`);
  if (typeof init.body === "string") headers.set("Content-Type", "application/json");
  const response = await fetch(base + path, {
    ...init,
    headers,
    cache: "no-store",
    redirect: "error",
  });
  if (response.status === 401) return requireLogin();
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(typeof body?.detail === "string" ? body.detail : `Request failed (${response.status}).`);
  }
  return response.status === 204 ? (undefined as T) : response.json();
}
