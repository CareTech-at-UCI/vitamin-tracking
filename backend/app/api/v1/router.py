"""
API Router for the application.

Includes all endpoint routers in one place.
"""

# NOTE: be sure to add all new endpoint routers here so that they are included in the API and accessible via the API routes

from fastapi import APIRouter, Depends

from app.api.core.config import get_settings
from app.api.deps.auth import get_current_user_id

from .endpoints import (
    meals,
    meal_items,
    users,
    dashboard,
    todos,
    diet_restrictions,
    dietary_plans,
    user_diet_restrictions,
    user_diet_plans,
    profile,
    nutrients,
    nutrient_goals,
    meal_nutrients,
    vitamin_breakdown,
    onboarding,
    scan,
)

router = APIRouter(dependencies=[Depends(get_current_user_id)])

router.include_router(users.router, prefix="/users", tags=["users"])
router.include_router(meals.router, prefix="/meals", tags=["meals"])
router.include_router(meal_items.router, prefix="/meal_items", tags=["meal_items"])
if get_settings().enable_workshop:
    router.include_router(todos.router, prefix="/todos", tags=["todos"])
router.include_router(diet_restrictions.router, prefix="/diet_restrictions", tags=["diet_restrictions"])
router.include_router(dietary_plans.router, prefix="/dietary_plans", tags=["dietary_plans"])
router.include_router(user_diet_restrictions.router, prefix="/user-diet-restrictions", tags=["user-diet-restrictions"])
router.include_router(user_diet_plans.router, prefix="/user-diet-plans", tags=["user-diet-plans"])
router.include_router(profile.router, prefix="/profile", tags=["profile"])
router.include_router(nutrients.router, prefix="/nutrients", tags=["nutrients"])
router.include_router(meal_nutrients.router, prefix="/meal-nutrients", tags=["meal-nutrients"])
router.include_router(nutrient_goals.router, prefix="/nutrient-goals", tags=["nutrient-goals"])
router.include_router(vitamin_breakdown.router, prefix="/vitamin-breakdown", tags=["vitamin-breakdown"])
router.include_router(dashboard.router, prefix="/dashboard", tags=["dashboard"])
router.include_router(onboarding.router, prefix="/onboarding", tags=["onboarding"])
router.include_router(scan.router, prefix="/scan", tags=["scan"])
