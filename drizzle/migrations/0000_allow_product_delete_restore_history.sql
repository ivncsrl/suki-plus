ALTER TABLE public.product_history
  DROP CONSTRAINT product_history_change_type_check;

ALTER TABLE public.product_history
  ADD CONSTRAINT product_history_change_type_check
  CHECK (change_type IN ('price', 'restock', 'delete', 'restore'));