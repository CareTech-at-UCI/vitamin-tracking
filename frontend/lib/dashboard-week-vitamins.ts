"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/utils/supabase/client";

import { apiFetch } from "@/lib/api";

type DashboardWeekVitamin = {
  nutrient_id: number;
  nutrient_name: string;
  symbol: string | null;
  unit: string | null;
  total_quantity: number;
  goal_quantity: number;
  percentage: number;
};

type DashboardWeekDay = {
  date: string;
  vitamins: DashboardWeekVitamin[];
};

type DashboardWeekResponse = {
  dates: string[];
  days: DashboardWeekDay[];
};

export type DashboardVitaminCard = {
  id: string;
  name: string;
  percentage: number;
};

export type DashboardWeekState = {
  vitamins: DashboardVitaminCard[];
  isLoading: boolean;
  error: string | null;
};

function toVitaminId(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

async function fetchDashboardWeek(userId: string): Promise<DashboardWeekResponse> {
  const params = new URLSearchParams({
    user_id: userId,
    time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  });
  return apiFetch(`/api/v1/dashboard/week?${params}`);
}

function pickWeekVitamins(response: DashboardWeekResponse): DashboardVitaminCard[] {
  const byNutrientId = new Map<
    number,
    { id: string; name: string; total: number; goal: number }
  >();

  for (const day of response.days) {
    for (const vitamin of day.vitamins) {
      const existing = byNutrientId.get(vitamin.nutrient_id);
      const total = (existing?.total ?? 0) + (vitamin.total_quantity ?? 0);
      const goal = vitamin.goal_quantity ?? existing?.goal ?? 0;

      byNutrientId.set(vitamin.nutrient_id, {
        id: toVitaminId(vitamin.nutrient_name),
        name: vitamin.nutrient_name,
        total,
        goal,
      });
    }
  }

  const cards: DashboardVitaminCard[] = Array.from(byNutrientId.values()).map(
    ({ id, name, total, goal }) => ({
      id,
      name,
      percentage: goal > 0 ? Math.round((total / goal) * 100 * 100) / 100 : 0,
    }),
  );

  return cards.sort((a, b) => a.name.localeCompare(b.name));
}

export function useDashboardWeekVitamins(): DashboardWeekState {
  const [vitamins, setVitamins] = useState<DashboardVitaminCard[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isActive = true;

    const loadVitamins = async () => {
      setIsLoading(true);
      setError(null);

      try {
        const supabase = createClient();
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (!isActive) {
          return;
        }

        if (authError || !user) {
          setVitamins([]);
          setError(
            authError?.message ?? "Sign in to view your vitamin dashboard.",
          );
          return;
        }

        const response = await fetchDashboardWeek(user.id);

        if (!isActive) {
          return;
        }

        setVitamins(pickWeekVitamins(response));
      } catch (fetchError) {
        if (!isActive) {
          return;
        }

        setError(
          fetchError instanceof Error
            ? fetchError.message
            : "Unable to load dashboard vitamin data.",
        );
        setVitamins([]);
      } finally {
        if (isActive) {
          setIsLoading(false);
        }
      }
    };

    void loadVitamins();

    return () => {
      isActive = false;
    };
  }, []);

  return { vitamins, isLoading, error };
}