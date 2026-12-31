import { apiFetch } from "@/lib/api";

export type VitaminDetail = {
  nutrient_id: number | null;
  nutrient_name: string;
  symbol: string | null;
  unit: string | null;
  total_quantity: number;
  goal_quantity: number;
  ratio: number | null;
};

export type VitaminDay = {
  date: string;
  vitamins: VitaminDetail[];
};

export type VitaminBreakdownResponse = {
  dates: string[];
  days: VitaminDay[];
};

async function fetchVitaminBreakdown(
  path: string,
  params: URLSearchParams,
): Promise<VitaminBreakdownResponse> {
  params.set("time_zone", Intl.DateTimeFormat().resolvedOptions().timeZone);
  return apiFetch(`${path}?${params.toString()}`);
}

/** `GET /api/v1/vitamin-breakdown` */
export async function getDailyVitaminBreakdown(
  userId: string,
  date: string,
): Promise<VitaminBreakdownResponse> {
  const params = new URLSearchParams({ user_id: userId, date });
  return fetchVitaminBreakdown("/api/v1/vitamin-breakdown/", params);
}

/** `GET /api/v1/vitamin-breakdown/week` */
export async function getWeeklyVitaminBreakdown(
  userId: string,
  anchorDate: string,
): Promise<VitaminBreakdownResponse> {
  const params = new URLSearchParams({
    user_id: userId,
    anchor_date: anchorDate,
  });
  return fetchVitaminBreakdown("/api/v1/vitamin-breakdown/week", params);
}
