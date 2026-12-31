-- VitaMind uses FastAPI for domain data. The browser still uses Supabase Auth
-- and storage.objects directly for access to its own private scan images.
-- Keep RLS enabled even when table grants are absent.
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meal_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meal_nutrients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meal_scans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.nutrient_goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_diet_restrictions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_dietary_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.diet_restrictions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dietary_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.nutrients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.food_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.food_item_nutrients ENABLE ROW LEVEL SECURITY;

-- Views must not confer their owner's privileges if grants change later (PG 15+).
ALTER VIEW public.daily_nutrition_view SET (security_invoker = true);
ALTER VIEW public.weekly_nutrition_view SET (security_invoker = true);

REVOKE ALL PRIVILEGES ON TABLE
    public.users, public.meals, public.meal_items, public.meal_nutrients,
    public.meal_scans, public.nutrient_goals, public.user_diet_restrictions,
    public.user_dietary_plans, public.diet_restrictions, public.dietary_plans,
    public.nutrients, public.food_items, public.food_item_nutrients,
    public.daily_nutrition_view, public.weekly_nutrition_view
FROM PUBLIC, anon, authenticated;

-- The teaching table is optional on installations without the workshop.
DO $$
BEGIN
    IF to_regclass('public.todos') IS NOT NULL THEN
        ALTER TABLE public.todos ENABLE ROW LEVEL SECURITY;
        REVOKE ALL PRIVILEGES ON TABLE public.todos FROM PUBLIC, anon, authenticated;
    END IF;
END $$;
