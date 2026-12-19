ALTER TABLE public.orders
  ADD COLUMN created_by_id uuid,
  ADD COLUMN updated_by_id uuid;

CREATE TABLE public.order_activity (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE ON UPDATE NO ACTION,
  actor_id uuid REFERENCES public.users(id) ON DELETE SET NULL ON UPDATE NO ACTION,
  actor_role varchar(30),
  activity_type varchar(50) NOT NULL,
  previous_value jsonb,
  new_value jsonb,
  description text,
  created_at timestamptz(6) NOT NULL DEFAULT now()
);
CREATE INDEX idx_order_activity_order_created ON public.order_activity(order_id, created_at);
CREATE INDEX idx_order_activity_actor ON public.order_activity(actor_id);
