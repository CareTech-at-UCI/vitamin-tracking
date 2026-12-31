-- Run with psql -v ON_ERROR_STOP=1 in an empty disposable PostgreSQL database.
BEGIN;
CREATE TABLE public.meal_items (id int PRIMARY KEY, food_item_id int, serving_size int);
CREATE TABLE public.food_item_nutrients (food_item_id int, nutrient_id int, quantity numeric);
CREATE TABLE public.meal_nutrients (
    item_id int, nutrient_id int, quantity numeric, PRIMARY KEY (item_id, nutrient_id)
);
\ir ../migrations/20261230000100_rescale_meal_nutrients.sql

INSERT INTO public.meal_items VALUES (1, 10, 1), (2, 10, 1), (3, NULL, 3);
INSERT INTO public.food_item_nutrients VALUES (10, 7, 367.2), (10, 8, 0.432);
INSERT INTO public.meal_nutrients VALUES (1, 7, 367.2), (2, 7, 100), (3, 9, 12);

DO $$
BEGIN
    UPDATE public.meal_items SET serving_size = 2 WHERE id = 1;
    ASSERT (SELECT quantity = 734.4 FROM public.meal_nutrients WHERE item_id = 1 AND nutrient_id = 7);
    ASSERT (SELECT quantity = 0.864 FROM public.meal_nutrients WHERE item_id = 1 AND nutrient_id = 8);
    UPDATE public.meal_items SET serving_size = 1 WHERE id IN (1, 2, 3);
    ASSERT (SELECT quantity = 367.2 FROM public.meal_nutrients WHERE item_id = 1 AND nutrient_id = 7);
    ASSERT (SELECT quantity = 100 FROM public.meal_nutrients WHERE item_id = 2);
    ASSERT (SELECT quantity = 4 FROM public.meal_nutrients WHERE item_id = 3);
    BEGIN
        UPDATE public.meal_items SET serving_size = 0 WHERE id = 1;
        ASSERT false, 'invalid serving count accepted';
    EXCEPTION WHEN raise_exception THEN
        ASSERT (SELECT serving_size = 1 FROM public.meal_items WHERE id = 1);
    END;
END;
$$;
ROLLBACK;
