import { apiFetch } from "@/lib/api";

export type OnboardingDietRestriction = {
  id: number;
  name: string;
  is_custom: boolean;
};

export type OnboardingDietaryPlan = {
  id: number;
  name: string;
  is_custom: boolean;
};

/** Matches `profile_picture_type` enum; legacy values may appear until migration runs. */
export type OnboardingProfilePicture =
  | "tomato"
  | "blueberry"
  | "watermelon"
  | "grape"
  | "fox"
  | "monkey"
  | "cat";

export type OnboardingState = {
  current_step: string | null;
  is_completed: boolean;
  first_name: string | null;
  last_name: string | null;
  date_of_birth: string | null;
  sex: "male" | "female" | "other" | null;
  nutrition_status: "standard" | "pregnancy" | "lactation" | null;
  height: number | null;
  weight: number | null;
  activity_level: number | null;
  diet_restrictions: OnboardingDietRestriction[] | null;
  dietary_plans: OnboardingDietaryPlan[] | null;
  profile_picture: OnboardingProfilePicture | null;
};

export async function getOnboarding(): Promise<OnboardingState> {
  return apiFetch("/api/v1/onboarding/");
}

export async function patchOnboardingStep(
  stepKey: string,
  body: Record<string, unknown>,
): Promise<void> {
  await apiFetch(`/api/v1/onboarding/step/${stepKey}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export async function completeOnboarding(): Promise<void> {
  await apiFetch("/api/v1/onboarding/complete", { method: "POST" });
}
