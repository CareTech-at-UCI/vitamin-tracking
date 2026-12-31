import { apiFetch } from "@/lib/api";

export type DietRestriction = {
  id: number;
  name: string;
  is_custom: boolean | null;
};

export type UserDietRestriction = {
  id: number;
  name: string;
  is_custom: boolean;
};

export async function getPresetDietRestrictions(): Promise<DietRestriction[]> {
  const data = await apiFetch<{ items: DietRestriction[] }>("/api/v1/diet_restrictions/?is_custom=false&limit=100");
  return data.items ?? [];
}



