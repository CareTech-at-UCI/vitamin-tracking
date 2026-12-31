import { isAuthRetryableFetchError, type AuthError } from "@supabase/supabase-js";

export function isAuthUnavailable(error: AuthError | null) {
  return isAuthRetryableFetchError(error) || error?.status === 429 || (error?.status ?? 0) >= 500;
}

export const authUnavailableMessage = "We couldn't verify your session. Please try again.";
