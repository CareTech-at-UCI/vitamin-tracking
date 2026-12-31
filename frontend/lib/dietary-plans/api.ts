import { apiFetch } from "@/lib/api";

export type DietaryPlan = {
  id: number;
  name: string;
  is_custom: boolean | null;
};

export type UserDietPlan = {
  id: number;
  name: string;
  is_custom: boolean;
};

export async function getPresetDietaryPlans(): Promise<DietaryPlan[]> {
  const data = await apiFetch<{ items: DietaryPlan[] }>("/api/v1/dietary_plans/?is_custom=false&limit=100");
  return data.items ?? [];
}
