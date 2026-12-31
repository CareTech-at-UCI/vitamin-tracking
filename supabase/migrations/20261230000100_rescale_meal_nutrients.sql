-- Both the single-item and meal sync endpoints update meal_items. Keep the
-- serving count and nutrient totals in the same database transaction.
CREATE FUNCTION public.rescale_meal_nutrients()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
    IF NEW.serving_size IS NULL OR NEW.serving_size <= 0 THEN
        RAISE EXCEPTION 'Serving size must be positive';
    END IF;

    -- Preserve manually entered nutrients without a catalog value. Older
    -- entries without a serving count are treated as a single portion.
    UPDATE public.meal_nutrients AS mn
    SET quantity = mn.quantity * NEW.serving_size / greatest(OLD.serving_size, 1)
    WHERE mn.item_id = NEW.id
      AND NOT EXISTS (
          SELECT 1 FROM public.food_item_nutrients AS fin
          WHERE fin.food_item_id = NEW.food_item_id AND fin.nutrient_id = mn.nutrient_id
      );

    -- Use the same per-serving source as log_scanned_meal, even when an
    -- earlier edit left the stored quantities out of sync.
    INSERT INTO public.meal_nutrients (item_id, nutrient_id, quantity)
    SELECT NEW.id, nutrient_id, quantity * NEW.serving_size
    FROM public.food_item_nutrients
    WHERE food_item_id = NEW.food_item_id
    ON CONFLICT (item_id, nutrient_id) DO UPDATE SET quantity = EXCLUDED.quantity;
    RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.rescale_meal_nutrients() FROM PUBLIC;

CREATE TRIGGER rescale_meal_nutrients
AFTER UPDATE OF serving_size ON public.meal_items
FOR EACH ROW WHEN (OLD.serving_size IS DISTINCT FROM NEW.serving_size)
EXECUTE FUNCTION public.rescale_meal_nutrients();
