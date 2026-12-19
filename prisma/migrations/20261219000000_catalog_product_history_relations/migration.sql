-- Keep products when categories are removed, and retain order snapshots when
-- their optional product/variant references are removed.
ALTER TABLE public.products
  ALTER COLUMN category_id DROP NOT NULL;

ALTER TABLE public.products
  DROP CONSTRAINT IF EXISTS products_category_id_fkey,
  ADD CONSTRAINT products_category_id_fkey
    FOREIGN KEY (category_id) REFERENCES public.categories(id)
    ON DELETE SET NULL ON UPDATE NO ACTION;

ALTER TABLE public.order_items
  DROP CONSTRAINT IF EXISTS order_items_product_id_fkey,
  ADD CONSTRAINT order_items_product_id_fkey
    FOREIGN KEY (product_id) REFERENCES public.products(id)
    ON DELETE SET NULL ON UPDATE NO ACTION;

ALTER TABLE public.order_items
  DROP CONSTRAINT IF EXISTS order_items_variant_id_fkey,
  ADD CONSTRAINT order_items_variant_id_fkey
    FOREIGN KEY (variant_id) REFERENCES public.product_variants(id)
    ON DELETE SET NULL ON UPDATE NO ACTION;
