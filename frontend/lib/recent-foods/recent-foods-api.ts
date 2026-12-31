import { apiFetch } from "@/lib/api";

export type RecentFoodsMealKey = "breakfast" | "lunch" | "dinner" | "snacks";

export type RecentFoodsApiItem = {
  id: number;
  meal_id: number;
  name: string;
  image_path: string | null;
};

export type MealEditorItem = {
  id?: number;
  meal_id: number;
  item_name: string;
  serving_size: number;
};

export type MealEditorNutrient = {
  nutrient_id: number;
  name: string;
  unit: string | null;
  quantity: number;
  daily_value: number | null;
};

export type MealEditorDetails = {
  id: number;
  consumed_at: string;
  type: "breakfast" | "lunch" | "dinner" | "snack";
  notes: string | null;
  items: MealEditorItem[];
  nutrients: MealEditorNutrient[];
};

export type RecentFoodsApiMeals = Record<RecentFoodsMealKey, RecentFoodsApiItem[]>;

export type RecentFoodsDayResponse = {
  date: string;
  meals: RecentFoodsApiMeals;
};

export async function getMealEditorDetails(
  mealId: number,
  userId: string,
): Promise<MealEditorDetails> {
  const [meal, itemResponse] = await Promise.all([
    apiFetch<{
      id: number;
      consumed_at: string;
      type: MealEditorDetails["type"];
      notes: string | null;
    }>(
      `/api/v1/meals/${mealId}`,
    ),
    apiFetch<{ items: MealEditorItem[] }>(`/api/v1/meal_items/meal/${mealId}`),
  ]);

  let nutrients: MealEditorNutrient[] = [];
  try {
    const [itemNutrients, goalsResponse] = await Promise.all([
      Promise.all(
        itemResponse.items
          .filter((item): item is MealEditorItem & { id: number } => item.id !== undefined)
          .map((item) =>
            apiFetch<{ items: Array<{ nutrient_id: number; quantity: number }> }>(
              `/api/v1/meal-nutrients/meal/${item.id}`,
            ),
          ),
      ),
      apiFetch<{ items: Array<{ nutrient_id: number; quantity: number }> }>(
        `/api/v1/nutrient-goals/user/${userId}`,
      ),
    ]);
    const totals = new Map<number, number>();
    for (const response of itemNutrients) {
      for (const nutrient of response.items) {
        totals.set(
          nutrient.nutrient_id,
          (totals.get(nutrient.nutrient_id) ?? 0) + Number(nutrient.quantity),
        );
      }
    }

    nutrients = await Promise.all(
      [...totals].map(async ([nutrientId, quantity]) => {
        const nutrient = await apiFetch<{
          id: number;
          name: string;
          unit: string | null;
        }>(`/api/v1/nutrients/${nutrientId}`);
        const dailyValue = goalsResponse.items.find(
          (goal) => goal.nutrient_id === nutrientId,
        )?.quantity;
        return {
          nutrient_id: nutrientId,
          name: nutrient.name,
          unit: nutrient.unit,
          quantity,
          daily_value:
            dailyValue && dailyValue > 0
              ? Math.round((quantity / dailyValue) * 100)
              : null,
        };
      }),
    );
  } catch {
    nutrients = [];
  }

  return { ...meal, items: itemResponse.items, nutrients };
}

export async function saveMealEditorDetails(
  meal: Pick<MealEditorDetails, "id" | "consumed_at" | "type" | "notes" | "items">,
): Promise<void> {
  const { id, consumed_at, type, notes, items } = meal;
  await apiFetch(`/api/v1/meals/${id}`, {
    method: "PUT",
    body: JSON.stringify({ consumed_at, type, notes }),
  });
  await apiFetch(`/api/v1/meal_items/meal/${id}/sync`, {
    method: "PUT",
    body: JSON.stringify({
      items: items.map(({ id: itemId, item_name, serving_size }) => ({
        ...(itemId !== undefined && itemId > 0 ? { id: itemId } : {}),
        item_name,
        serving_size,
      })),
    }),
  });
}

export async function deleteMeal(mealId: number): Promise<void> {
  await apiFetch(`/api/v1/meals/${mealId}`, { method: "DELETE" });
}

export async function getRecentFoodsDay(
  date: string,
  userId: string,
): Promise<RecentFoodsDayResponse> {
  const [year, month, day] = date.split("-").map(Number);
  const params = new URLSearchParams({
    date,
    user_id: userId,
    start_at: new Date(year, month - 1, day).toISOString(),
    end_at: new Date(year, month - 1, day + 1).toISOString(),
  });
  return apiFetch(`/api/v1/meals/recent-foods?${params}`);
}
