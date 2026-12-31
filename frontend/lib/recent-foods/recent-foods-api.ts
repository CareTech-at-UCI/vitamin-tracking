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
  perServing?: Array<{ nutrient_id: number; quantity: number }>;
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
  nutrients: Array<Omit<MealEditorNutrient, "quantity" | "daily_value"> & { goal?: number }>;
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

  let nutrients: MealEditorDetails["nutrients"] = [];
  let items = itemResponse.items;
  try {
    const [withPortions, goals, catalog] = await Promise.all([
      Promise.all(items.map(async (item) => {
        const { items: amounts } = await apiFetch<{
          items: Array<{ nutrient_id: number; quantity: number }>;
        }>(`/api/v1/meal-nutrients/meal/${item.id}`);
        return {
          ...item,
          perServing: amounts.map(({ nutrient_id, quantity }) => ({
            nutrient_id,
            quantity: Number(quantity) / Math.max(1, item.serving_size),
          })),
        };
      })),
      apiFetch<{ items: Array<{ nutrient_id: number; quantity: number }> }>(
        `/api/v1/nutrient-goals/user/${userId}`,
      ),
      apiFetch<{ items: Array<{ id: number; name: string; unit: string | null }> }>(
        "/api/v1/nutrients/",
      ),
    ]);
    items = withPortions;
    nutrients = catalog.items.map(({ id, name, unit }) => ({
      nutrient_id: id,
      name,
      unit,
      goal: goals.items.find((goal) => goal.nutrient_id === id)?.quantity,
    }));
  } catch {
    // Keep the meal editable if nutrient details are unavailable.
    nutrients = [];
  }

  return { ...meal, items, nutrients };
}

export function mealTotals(meal: MealEditorDetails): MealEditorNutrient[] {
  const totals = new Map<number, number>();
  for (const item of meal.items) {
    for (const { nutrient_id, quantity } of item.perServing ?? []) {
      totals.set(nutrient_id, (totals.get(nutrient_id) ?? 0) + quantity * item.serving_size);
    }
  }
  return meal.nutrients.flatMap(({ goal, ...nutrient }) => {
    const quantity = totals.get(nutrient.nutrient_id);
    if (quantity === undefined) return [];
    return [{
      ...nutrient,
      quantity,
      daily_value: goal && goal > 0 ? Math.round((quantity / goal) * 100) : null,
    }];
  });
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
