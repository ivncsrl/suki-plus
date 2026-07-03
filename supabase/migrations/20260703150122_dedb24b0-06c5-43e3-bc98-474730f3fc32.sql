ALTER TABLE public.products ADD COLUMN IF NOT EXISTS deleted_at timestamptz;
CREATE INDEX IF NOT EXISTS idx_products_deleted_at ON public.products(user_id, deleted_at);

CREATE OR REPLACE FUNCTION public.log_product_history()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.buying_price IS DISTINCT FROM OLD.buying_price
       OR NEW.selling_price IS DISTINCT FROM OLD.selling_price THEN
      INSERT INTO public.product_history (product_id, user_id, change_type, old_buying_price, new_buying_price, old_selling_price, new_selling_price)
      VALUES (NEW.id, NEW.user_id, 'price', OLD.buying_price, NEW.buying_price, OLD.selling_price, NEW.selling_price);
    END IF;
    IF NEW.stock IS DISTINCT FROM OLD.stock AND NEW.stock > OLD.stock THEN
      INSERT INTO public.product_history (product_id, user_id, change_type, old_stock, new_stock)
      VALUES (NEW.id, NEW.user_id, 'restock', OLD.stock, NEW.stock);
    END IF;
    IF NEW.deleted_at IS DISTINCT FROM OLD.deleted_at THEN
      IF NEW.deleted_at IS NOT NULL AND OLD.deleted_at IS NULL THEN
        INSERT INTO public.product_history (product_id, user_id, change_type)
        VALUES (NEW.id, NEW.user_id, 'delete');
      ELSIF NEW.deleted_at IS NULL AND OLD.deleted_at IS NOT NULL THEN
        INSERT INTO public.product_history (product_id, user_id, change_type)
        VALUES (NEW.id, NEW.user_id, 'restore');
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS log_product_history_trigger ON public.products;
CREATE TRIGGER log_product_history_trigger
AFTER UPDATE ON public.products
FOR EACH ROW EXECUTE FUNCTION public.log_product_history();