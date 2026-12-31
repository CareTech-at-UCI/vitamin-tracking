"""Validate nested resources before using the service-role client."""

from fastapi import HTTPException
from supabase import Client


def require_meal(supabase: Client, meal_id: int, user_id: str) -> None:
    rows = (
        supabase.table("meals").select("id")
        .eq("id", meal_id).eq("user_id", user_id).limit(1).execute().data
    )
    if not rows:
        raise HTTPException(404, "Meal not found")


def require_item(supabase: Client, item_id: int, user_id: str) -> None:
    rows = (
        supabase.table("meal_items").select("id, meals!inner(user_id)")
        .eq("id", item_id).eq("meals.user_id", user_id).limit(1).execute().data
    )
    if not rows:
        raise HTTPException(404, "Meal item not found")
