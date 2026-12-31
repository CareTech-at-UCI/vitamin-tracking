"""
Meal endpoints.
"""

from datetime import date, datetime, time, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from supabase import Client

from app.api.deps.auth import CurrentUserId, OwnUserId
from app.api.deps.ownership import require_meal
from app.api.deps.supabase import get_supabase_admin
from app.api.services.scan_service import remove_meal_images
from app.api.schemas.meals import (
    ListMealsResponse,
    MealCreate,
    MealDeleteResponse,
    MealRow,
    MealUpdate,
    RecentFoodsDayResponse,
)

router = APIRouter()

RECENT_FOODS_MEAL_KEYS = ("breakfast", "lunch", "dinner", "snacks")


@router.get("/", response_model=ListMealsResponse)
async def get_meals(
    current: CurrentUserId,
    limit: int = Query(default=20, ge=1, le=100), # change limits as needed
    supabase: Client = Depends(get_supabase_admin),
):
    """List rows from meals"""
    try:
        response = (
            supabase.table("meals")
            .select("*")
            .eq("user_id", current)
            .limit(limit)
            .execute()
        )
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Supabase query failed: {exc}") from exc

    return {"count": len(response.data or []), "items": response.data or []}


@router.get("/user/{user_id}", response_model=ListMealsResponse)
async def get_user_meals(
    user_id: OwnUserId,
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    start_date: datetime | None = Query(default=None),
    end_date: datetime | None = Query(default=None),
    supabase: Client = Depends(get_supabase_admin),
):
    """List meals for one user with optional date filtering."""
    try:
        user_response = (
            supabase.table("users")
            .select("id")
            .eq("id", str(user_id))
            .limit(1)
            .execute()
        )
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Supabase user lookup failed: {exc}") from exc

    if not (user_response.data or []):
        raise HTTPException(status_code=404, detail="User not found")

    try:
        query = (
            supabase.table("meals")
            .select("*")
            .eq("user_id", str(user_id))
            .order("consumed_at", desc=True)
        )
        if start_date is not None:
            query = query.gte("consumed_at", start_date.isoformat())
        if end_date is not None:
            query = query.lte("consumed_at", end_date.isoformat())
        response = query.range(offset, offset + limit - 1).execute()
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Supabase query failed: {exc}") from exc

    items = response.data or []
    return {"count": len(items), "items": items}


@router.get("/recent-foods", response_model=RecentFoodsDayResponse)
async def get_recent_foods_for_day(
    user_id: OwnUserId,
    date_value: date = Query(..., alias="date"),
    start_at: datetime | None = Query(default=None),
    end_at: datetime | None = Query(default=None),
    supabase: Client = Depends(get_supabase_admin),
):
    """Return logged meal items for one user's local calendar day."""
    if (start_at is None) != (end_at is None):
        raise HTTPException(status_code=422, detail="Provide both start_at and end_at")
    if start_at is not None and end_at is not None:
        if start_at.tzinfo is None or end_at.tzinfo is None or start_at >= end_at:
            raise HTTPException(status_code=422, detail="Provide ordered timezone-aware day bounds")
        day_start, next_day_start = start_at, end_at
    else:
        day_start = datetime.combine(date_value, time.min, tzinfo=timezone.utc)
        next_day_start = day_start + timedelta(days=1)

    try:
        user_response = (
            supabase.table("users")
            .select("id")
            .eq("id", str(user_id))
            .limit(1)
            .execute()
        )
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Supabase user lookup failed: {exc}") from exc

    if not (user_response.data or []):
        raise HTTPException(status_code=404, detail="User not found")

    try:
        meals_response = (
            supabase.table("meals")
            .select("id, type, consumed_at")
            .eq("user_id", str(user_id))
            .gte("consumed_at", day_start.isoformat())
            .lt("consumed_at", next_day_start.isoformat())
            .order("consumed_at")
            .execute()
        )
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Supabase meals query failed: {exc}") from exc

    meals = meals_response.data or []
    grouped_items = {key: [] for key in RECENT_FOODS_MEAL_KEYS}
    if not meals:
        return {"date": date_value, "meals": grouped_items}

    meal_ids = [meal["id"] for meal in meals]
    meal_type_by_id = {
        meal["id"]: "snacks" if meal.get("type") == "snack" else meal.get("type")
        for meal in meals
    }

    try:
        items_response = (
            supabase.table("meal_items")
            .select("id, meal_id, item_name")
            .in_("meal_id", meal_ids)
            .order("id")
            .execute()
        )
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Supabase meal items query failed: {exc}") from exc

    try:
        scans_response = (
            supabase.table("meal_scans")
            .select("meal_id, image_path")
            .eq("user_id", str(user_id))
            .in_("meal_id", meal_ids)
            .order("created_at")
            .execute()
        )
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Supabase meal scans query failed: {exc}") from exc

    image_path_by_meal_id: dict[int, str] = {}
    for scan in scans_response.data or []:
        image_path_by_meal_id.setdefault(scan["meal_id"], scan["image_path"])

    for item in items_response.data or []:
        meal_key = meal_type_by_id.get(item.get("meal_id"))
        if meal_key not in grouped_items:
            continue
        grouped_items[meal_key].append(
            {
                "id": item["id"],
                "meal_id": item["meal_id"],
                "name": item["item_name"],
                "image_path": image_path_by_meal_id.get(item["meal_id"]),
            }
        )

    return {"date": date_value, "meals": grouped_items}


@router.post("/", response_model=MealRow)
async def create_meal(
    current: CurrentUserId,
    body: MealCreate,
    supabase: Client = Depends(get_supabase_admin),
):
    """
    Create a new meal entry
    """
    if body.user_id is not None and str(body.user_id) != current:
        raise HTTPException(403, "Access denied.")
    try:
        response = (
            supabase.table("meals")
            .insert({
                "user_id": current,
                "consumed_at": body.consumed_at.isoformat(),
                "type": body.type.value,
                "notes": body.notes,
            })
            .execute()
        )
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Supabase query failed: {exc}") from exc

    rows = response.data or []
    if not rows:
        raise HTTPException(status_code=404, detail="meal not found")
    
    # creates meal
    return rows[0]


@router.get("/{meal_id}", response_model=MealRow)
async def get_meal(
    current: CurrentUserId,
    meal_id: int,
    supabase: Client = Depends(get_supabase_admin),
):
    """Get a single meal by ID"""
    try:
        response = (
            supabase.table("meals")
            .select("*")
            .eq("id", meal_id).eq("user_id", current)
            .limit(1)
            .execute()
        )
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Supabase query failed: {exc}") from exc

    rows = response.data or []
    if not rows:
        raise HTTPException(status_code=404, detail="Meal not found")
    
    # gets the meal
    return rows[0]


@router.put("/{meal_id}", response_model=MealRow)
async def update_meal(
    current: CurrentUserId,
    meal_id: int,
    body: MealUpdate,
    supabase: Client = Depends(get_supabase_admin),
):
    """Update a meal entry"""
    update_data = {}
    if body.consumed_at:
        update_data["consumed_at"] = body.consumed_at.isoformat()
    if body.type:
        update_data["type"] = body.type.value
    if body.notes is not None:
        update_data["notes"] = body.notes

    if not update_data:
        raise HTTPException(status_code=400, detail="Provide at least one field to update")

    try:
        response = (
            supabase.table("meals")
            .update(update_data).eq("id", meal_id).eq("user_id", current)
            .execute()
        )
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Supabase query failed: {exc}") from exc

    rows = response.data or []
    if not rows:
        raise HTTPException(status_code=404, detail="meal not found")
    
    # update
    return rows[0]


@router.delete("/{meal_id}", response_model=MealDeleteResponse)
def delete_meal(
    current: CurrentUserId,
    meal_id: int,
    supabase: Client = Depends(get_supabase_admin),
):
    """Delete the owner's photos before cascading away their storage paths."""
    require_meal(supabase, meal_id, current)
    try:
        remove_meal_images(supabase, current, meal_id)
    except Exception as exc:
        # Keep the meal and its paths for a retry if Storage is unavailable.
        raise HTTPException(503, "Unable to remove meal photos.") from exc

    try:
        response = (
            supabase.table("meals")
            .delete().eq("id", meal_id).eq("user_id", current)
            .execute()
        )
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Supabase query failed: {exc}") from exc

    if not response.data:
        raise HTTPException(status_code=404, detail="Meal not found")
    
    return {"deleted": True, "id": meal_id}
