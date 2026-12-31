import { apiFetch } from "@/lib/api";

type MatchedFood = {
  id: number;
  class_id: number;
  name: string;
  confidence: number;
};

type InferenceResult = {
  foods?: MatchedFood[];
};

export type DetectedFood = {
  foodItemId: number;
  name: string;
  confidence: number;
};

export type MealType = "breakfast" | "lunch" | "dinner" | "snack";

export type LogMealItem = {
  foodItemId?: number;
  name: string;
  servings: number;
};

export type LoggedNutrient = {
  nutrient_id: number;
  name: string;
  symbol: string | null;
  unit: string | null;
  quantity: number;
};

export type LogMealResponse = {
  meal_id: number;
  items: { food_item_id: number; name: string; servings: number }[];
  nutrients: LoggedNutrient[];
  image_path: string | null;
};

export function formatFoodName(name: string): string {
  return name.replace(/-/g, " ");
}

export function mealTypeForTime(date: Date): MealType {
  const hour = date.getHours();
  if (hour >= 4 && hour < 11) return "breakfast";
  if (hour >= 11 && hour < 16) return "lunch";
  if (hour >= 16 && hour < 22) return "dinner";
  return "snack";
}

export async function inferFoodImage(image: Blob): Promise<DetectedFood[]> {
  const formData = new FormData();
  formData.append("image", image, image instanceof File ? image.name : "capture.jpg");

  const result = await apiFetch<InferenceResult>("/api/v1/scan/infer", {
    method: "POST",
    body: formData,
  });
  return (result.foods ?? []).map((food) => ({
    foodItemId: food.id,
    name: formatFoodName(food.name),
    confidence: food.confidence,
  }));
}

export async function logScannedMeal(
  items: LogMealItem[],
  image?: Blob | null,
  consumedAt: Date = new Date(),
): Promise<LogMealResponse> {
  const formData = new FormData();
  formData.append(
    "payload",
    JSON.stringify({
      type: mealTypeForTime(consumedAt),
      consumed_at: consumedAt.toISOString(),
      items: items.map((item) =>
        item.foodItemId
          ? { food_item_id: item.foodItemId, servings: item.servings }
          : { name: item.name, servings: item.servings },
      ),
    }),
  );
  if (image) {
    formData.append("image", image, image instanceof File ? image.name : "capture.jpg");
  }

  return apiFetch("/api/v1/scan/log", { method: "POST", body: formData });
}
