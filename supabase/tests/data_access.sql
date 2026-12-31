-- Run with psql -v ON_ERROR_STOP=1 after the access migration.
DO $$
DECLARE
    item record;
    client_role text;
BEGIN
    FOR item IN
        SELECT oid, relname, relkind, relrowsecurity, reloptions
        FROM pg_class
        WHERE relnamespace = 'public'::regnamespace
          AND relname IN ('users','meals','meal_items','meal_nutrients','meal_scans',
            'nutrient_goals','user_diet_restrictions','user_dietary_plans','diet_restrictions',
            'dietary_plans','nutrients','food_items','food_item_nutrients','todos',
            'daily_nutrition_view','weekly_nutrition_view')
    LOOP
        IF item.relkind = 'r' AND NOT item.relrowsecurity THEN
            RAISE EXCEPTION 'RLS disabled for %', item.relname;
        END IF;
        IF item.relkind = 'v' AND NOT coalesce('security_invoker=true' = ANY(item.reloptions), false) THEN
            RAISE EXCEPTION 'View % must use invoker permissions', item.relname;
        END IF;
        FOREACH client_role IN ARRAY ARRAY['anon','authenticated'] LOOP
            IF has_table_privilege(client_role, item.oid, 'SELECT, INSERT, UPDATE, DELETE, TRUNCATE')
               OR has_any_column_privilege(client_role, item.oid, 'SELECT, INSERT, UPDATE') THEN
                RAISE EXCEPTION 'Unexpected grant for % on %', client_role, item.relname;
            END IF;
        END LOOP;
        IF NOT has_table_privilege('service_role', item.oid, 'SELECT') THEN
            RAISE EXCEPTION 'API access missing on %', item.relname;
        END IF;
    END LOOP;
END $$;
