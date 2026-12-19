-- Keep the oldest existing default for each customer before enforcing uniqueness.
WITH ranked_defaults AS (
  SELECT id, row_number() OVER (PARTITION BY user_id ORDER BY created_at ASC, id ASC) AS position
  FROM public.customer_addresses
  WHERE is_default = true
)
UPDATE public.customer_addresses AS addresses
SET is_default = false
FROM ranked_defaults
WHERE addresses.id = ranked_defaults.id AND ranked_defaults.position > 1;

CREATE UNIQUE INDEX customer_addresses_one_default_per_user
  ON public.customer_addresses (user_id)
  WHERE is_default = true;
