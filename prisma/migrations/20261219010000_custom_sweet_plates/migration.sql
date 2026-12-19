CREATE TYPE public.cart_item_type AS ENUM ('NORMAL', 'CUSTOM_PLATE');
CREATE TYPE public.syrup_preference AS ENUM ('LIGHT_SYRUP', 'STANDARD_SYRUP', 'SEPARATE_SIDE_SYRUP_JUG');

ALTER TABLE public.cart_items DROP CONSTRAINT IF EXISTS cart_items_variant_unique;
DROP INDEX IF EXISTS public.cart_items_variant_unique;
ALTER TABLE public.cart_items ALTER COLUMN product_variant_id DROP NOT NULL;
ALTER TABLE public.cart_items ADD COLUMN type public.cart_item_type NOT NULL DEFAULT 'NORMAL';
ALTER TABLE public.cart_items ADD COLUMN syrup_preference public.syrup_preference NOT NULL DEFAULT 'STANDARD_SYRUP';
ALTER TABLE public.cart_items DROP CONSTRAINT IF EXISTS cart_items_product_variant_id_fkey;
ALTER TABLE public.cart_items ADD CONSTRAINT cart_items_product_variant_id_fkey FOREIGN KEY (product_variant_id) REFERENCES public.product_variants(id) ON DELETE CASCADE ON UPDATE NO ACTION;
CREATE UNIQUE INDEX cart_items_variant_syrup_unique ON public.cart_items(cart_id, product_variant_id, syrup_preference);

ALTER TABLE public.order_items ADD COLUMN type public.cart_item_type NOT NULL DEFAULT 'NORMAL';
ALTER TABLE public.order_items ADD COLUMN syrup_preference public.syrup_preference NOT NULL DEFAULT 'STANDARD_SYRUP';

CREATE TABLE public.custom_plate_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cart_item_id uuid NOT NULL REFERENCES public.cart_items(id) ON DELETE CASCADE ON UPDATE NO ACTION,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE ON UPDATE NO ACTION,
  variant_id uuid NOT NULL REFERENCES public.product_variants(id) ON DELETE CASCADE ON UPDATE NO ACTION,
  CONSTRAINT custom_plate_items_product_unique UNIQUE (cart_item_id, product_id)
);
CREATE INDEX custom_plate_items_cart_item_id_idx ON public.custom_plate_items(cart_item_id);

CREATE TABLE public.order_custom_plate_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_item_id uuid NOT NULL REFERENCES public.order_items(id) ON DELETE CASCADE ON UPDATE NO ACTION,
  product_name_en varchar(200) NOT NULL,
  product_name_de varchar(200) NOT NULL,
  variant_size varchar(80) NOT NULL,
  unit_price numeric(12,2) NOT NULL
);
CREATE INDEX order_custom_plate_items_order_item_id_idx ON public.order_custom_plate_items(order_item_id);
