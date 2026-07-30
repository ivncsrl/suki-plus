-- =====================================================================
-- Suki+ / Tindahan — complete initial schema
-- Run this ONCE against a fresh Supabase project (SQL Editor or CLI),
-- BEFORE loading any data.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Shared helper functions
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- ---------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------
CREATE TABLE public.profiles (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  store_name text NOT NULL DEFAULT 'My Store',
  owner_name text,
  track_inventory boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own profile" ON public.profiles
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own profile" ON public.profiles
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own profile" ON public.profiles
  FOR UPDATE TO authenticated USING (auth.uid() = user_id);

CREATE TRIGGER update_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Auto-create a profile for every new auth user
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  INSERT INTO public.profiles (user_id, store_name) VALUES (NEW.id, 'My Sari-Sari Store');
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ---------------------------------------------------------------------
-- products
-- ---------------------------------------------------------------------
CREATE TABLE public.products (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  brand text,
  category text DEFAULT '',
  package_type text,
  size_value text,
  image_url text,
  stock numeric DEFAULT 0,
  buying_price numeric NOT NULL DEFAULT 0,
  selling_price numeric NOT NULL DEFAULT 0,
  price_updated_at timestamptz,
  stock_updated_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_products_deleted_at ON public.products (user_id, deleted_at);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.products TO authenticated;
GRANT ALL ON public.products TO service_role;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own products" ON public.products
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own products" ON public.products
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own products" ON public.products
  FOR UPDATE TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own products" ON public.products
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- ---------------------------------------------------------------------
-- product_variants
-- ---------------------------------------------------------------------
CREATE TABLE public.product_variants (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  name text NOT NULL,
  buying_price numeric NOT NULL DEFAULT 0,
  selling_price numeric NOT NULL DEFAULT 0,
  stock numeric,
  image_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_product_variants_product ON public.product_variants (product_id);
CREATE INDEX idx_product_variants_user ON public.product_variants (user_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.product_variants TO authenticated;
GRANT ALL ON public.product_variants TO service_role;
ALTER TABLE public.product_variants ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users select own variants" ON public.product_variants
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users insert own variants" ON public.product_variants
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users update own variants" ON public.product_variants
  FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users delete own variants" ON public.product_variants
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE TRIGGER update_product_variants_updated_at
  BEFORE UPDATE ON public.product_variants
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ---------------------------------------------------------------------
-- product_history
-- NOTE: change_type also allows 'delete' / 'restore' (soft-delete events).
-- ---------------------------------------------------------------------
CREATE TABLE public.product_history (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  change_type text NOT NULL CHECK (change_type IN ('price', 'restock', 'delete', 'restore')),
  old_buying_price numeric,
  new_buying_price numeric,
  old_selling_price numeric,
  new_selling_price numeric,
  old_stock numeric,
  new_stock numeric,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_product_history_product ON public.product_history (product_id, created_at DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.product_history TO authenticated;
GRANT ALL ON public.product_history TO service_role;
ALTER TABLE public.product_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own product history" ON public.product_history
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users insert own product history" ON public.product_history
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users update own product history" ON public.product_history
  FOR UPDATE TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users delete own product history" ON public.product_history
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.track_product_changes()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.price_updated_at := now();
    NEW.stock_updated_at := now();
  ELSIF TG_OP = 'UPDATE' THEN
    IF NEW.buying_price IS DISTINCT FROM OLD.buying_price
       OR NEW.selling_price IS DISTINCT FROM OLD.selling_price THEN
      NEW.price_updated_at := now();
    END IF;
    IF NEW.stock IS DISTINCT FROM OLD.stock AND NEW.stock > OLD.stock THEN
      NEW.stock_updated_at := now();
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.log_product_history()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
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

CREATE TRIGGER track_product_changes_trigger
  BEFORE INSERT OR UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.track_product_changes();

CREATE TRIGGER log_product_history_trigger
  AFTER UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.log_product_history();

CREATE TRIGGER update_products_updated_at
  BEFORE UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ---------------------------------------------------------------------
-- transactions / transaction_items
-- ---------------------------------------------------------------------
CREATE TABLE public.transactions (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  total numeric NOT NULL DEFAULT 0,
  profit numeric NOT NULL DEFAULT 0,
  paid numeric NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_transactions_user_created ON public.transactions (user_id, created_at DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.transactions TO authenticated;
GRANT ALL ON public.transactions TO service_role;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own transactions" ON public.transactions
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own transactions" ON public.transactions
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own transactions" ON public.transactions
  FOR UPDATE TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own transactions" ON public.transactions
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE TABLE public.transaction_items (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  transaction_id uuid NOT NULL REFERENCES public.transactions(id) ON DELETE CASCADE,
  product_name text NOT NULL,
  quantity numeric NOT NULL,
  price numeric NOT NULL,
  cost numeric NOT NULL,
  variant_id uuid,
  variant_name text
);

CREATE INDEX idx_transaction_items_transaction ON public.transaction_items (transaction_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.transaction_items TO authenticated;
GRANT ALL ON public.transaction_items TO service_role;
ALTER TABLE public.transaction_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own transaction items" ON public.transaction_items
  FOR SELECT TO authenticated USING (EXISTS (
    SELECT 1 FROM public.transactions t WHERE t.id = transaction_items.transaction_id AND t.user_id = auth.uid()));
CREATE POLICY "Users can insert own transaction items" ON public.transaction_items
  FOR INSERT TO authenticated WITH CHECK (EXISTS (
    SELECT 1 FROM public.transactions t WHERE t.id = transaction_items.transaction_id AND t.user_id = auth.uid()));
CREATE POLICY "Users can update own transaction items" ON public.transaction_items
  FOR UPDATE TO authenticated USING (EXISTS (
    SELECT 1 FROM public.transactions t WHERE t.id = transaction_items.transaction_id AND t.user_id = auth.uid()));
CREATE POLICY "Users can delete own transaction items" ON public.transaction_items
  FOR DELETE TO authenticated USING (EXISTS (
    SELECT 1 FROM public.transactions t WHERE t.id = transaction_items.transaction_id AND t.user_id = auth.uid()));

-- ---------------------------------------------------------------------
-- expenses
-- ---------------------------------------------------------------------
CREATE TABLE public.expenses (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type text NOT NULL DEFAULT 'Other',
  description text DEFAULT '',
  amount numeric NOT NULL DEFAULT 0,
  date date NOT NULL DEFAULT CURRENT_DATE,
  destination text,
  receipt_number text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_expenses_user_date ON public.expenses (user_id, date DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.expenses TO authenticated;
GRANT ALL ON public.expenses TO service_role;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own expenses" ON public.expenses
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own expenses" ON public.expenses
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own expenses" ON public.expenses
  FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can delete own expenses" ON public.expenses
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- ---------------------------------------------------------------------
-- notes
-- ---------------------------------------------------------------------
CREATE TABLE public.notes (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL,
  content text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.notes TO authenticated;
GRANT ALL ON public.notes TO service_role;
ALTER TABLE public.notes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own notes" ON public.notes
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users can create their own notes" ON public.notes
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update their own notes" ON public.notes
  FOR UPDATE TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users can delete their own notes" ON public.notes
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- ---------------------------------------------------------------------
-- GCash
-- ---------------------------------------------------------------------
CREATE TABLE public.gcash_settings (
  user_id uuid NOT NULL PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  wallet_balance numeric NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.gcash_settings TO authenticated;
GRANT ALL ON public.gcash_settings TO service_role;
ALTER TABLE public.gcash_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own gcash settings" ON public.gcash_settings
  FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TRIGGER gcash_settings_updated_at
  BEFORE UPDATE ON public.gcash_settings
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.gcash_transactions (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('cash_in', 'cash_out', 'mobile_load', 'bills_payment')),
  amount numeric NOT NULL CHECK (amount > 0),
  fee numeric NOT NULL DEFAULT 0 CHECK (fee >= 0),
  customer_name text,
  reference_number text,
  notes text,
  transaction_date date NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX gcash_transactions_user_created_idx ON public.gcash_transactions (user_id, created_at DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.gcash_transactions TO authenticated;
GRANT ALL ON public.gcash_transactions TO service_role;
ALTER TABLE public.gcash_transactions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own gcash transactions" ON public.gcash_transactions
  FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.gcash_wallet_delta(p_type text, p_amount numeric)
RETURNS numeric
LANGUAGE sql
IMMUTABLE
SET search_path TO 'public'
AS $$
  SELECT CASE p_type
    WHEN 'cash_out' THEN p_amount
    WHEN 'cash_in' THEN -p_amount
    WHEN 'mobile_load' THEN -p_amount
    WHEN 'bills_payment' THEN -p_amount
    ELSE 0
  END;
$$;

CREATE OR REPLACE FUNCTION public.ensure_gcash_settings(p_user uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  INSERT INTO public.gcash_settings(user_id) VALUES (p_user)
  ON CONFLICT (user_id) DO NOTHING;
END;
$$;

CREATE OR REPLACE FUNCTION public.sync_gcash_wallet()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_user uuid;
BEGIN
  IF TG_OP = 'INSERT' THEN
    v_user := NEW.user_id;
    PERFORM public.ensure_gcash_settings(v_user);
    UPDATE public.gcash_settings
       SET wallet_balance = wallet_balance + public.gcash_wallet_delta(NEW.type, NEW.amount)
     WHERE user_id = v_user;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    v_user := OLD.user_id;
    UPDATE public.gcash_settings
       SET wallet_balance = wallet_balance - public.gcash_wallet_delta(OLD.type, OLD.amount)
     WHERE user_id = v_user;
    RETURN OLD;
  ELSIF TG_OP = 'UPDATE' THEN
    v_user := NEW.user_id;
    UPDATE public.gcash_settings
       SET wallet_balance = wallet_balance
                          - public.gcash_wallet_delta(OLD.type, OLD.amount)
                          + public.gcash_wallet_delta(NEW.type, NEW.amount)
     WHERE user_id = v_user;
    RETURN NEW;
  END IF;
  RETURN NULL;
END;
$$;

CREATE TRIGGER gcash_transactions_sync_wallet
  AFTER INSERT OR UPDATE OR DELETE ON public.gcash_transactions
  FOR EACH ROW EXECUTE FUNCTION public.sync_gcash_wallet();

-- ---------------------------------------------------------------------
-- Reporting / POS functions
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_best_sellers()
RETURNS TABLE(name text, quantity numeric, revenue numeric)
LANGUAGE sql
STABLE
SET search_path TO 'public'
AS $$
  SELECT ti.product_name AS name,
         SUM(ti.quantity)::numeric AS quantity,
         SUM(ti.quantity * ti.price)::numeric AS revenue
  FROM public.transaction_items ti
  JOIN public.transactions t ON t.id = ti.transaction_id
  WHERE t.user_id = auth.uid()
  GROUP BY ti.product_name
  ORDER BY SUM(ti.quantity) DESC;
$$;

CREATE OR REPLACE FUNCTION public.process_pos_sale(p_paid numeric, p_items jsonb)
RETURNS uuid
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
DECLARE
  v_transaction_id uuid;
  v_total numeric := 0;
  v_profit numeric := 0;
  v_item jsonb;
  v_quantity numeric;
  v_track boolean := false;
  v_variant_id uuid;
  v_product_id uuid;
  v_sell numeric;
  v_buy numeric;
  v_stock numeric;
  v_name text;
  v_variant_name text;
  v_prod_name text;
  v_var_name text;
  v_var_sell numeric;
  v_var_buy numeric;
  v_var_stock numeric;
  v_prod_sell numeric;
  v_prod_buy numeric;
  v_prod_stock numeric;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'You must be signed in to process a sale';
  END IF;
  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Sale must include at least one item';
  END IF;

  SELECT COALESCE(track_inventory, false) INTO v_track FROM public.profiles WHERE user_id = auth.uid();

  FOR v_item IN SELECT value FROM jsonb_array_elements(p_items) LOOP
    v_quantity := (v_item->>'quantity')::numeric;
    IF v_quantity IS NULL OR v_quantity <= 0 THEN
      RAISE EXCEPTION 'Invalid quantity for sale item';
    END IF;

    v_product_id := (v_item->>'product_id')::uuid;
    v_variant_id := NULLIF(v_item->>'variant_id','')::uuid;

    SELECT name, selling_price, buying_price, stock
      INTO v_prod_name, v_prod_sell, v_prod_buy, v_prod_stock
      FROM public.products
     WHERE id = v_product_id AND user_id = auth.uid();
    IF NOT FOUND THEN RAISE EXCEPTION 'Product not found'; END IF;

    IF v_variant_id IS NOT NULL THEN
      SELECT name, selling_price, buying_price, stock
        INTO v_var_name, v_var_sell, v_var_buy, v_var_stock
        FROM public.product_variants
       WHERE id = v_variant_id AND product_id = v_product_id AND user_id = auth.uid();
      IF NOT FOUND THEN RAISE EXCEPTION 'Variant not found'; END IF;
      v_sell := v_var_sell;
      v_buy := v_var_buy;
      v_stock := v_var_stock;
      v_name := v_prod_name || ' - ' || v_var_name;
    ELSE
      v_sell := v_prod_sell;
      v_buy := v_prod_buy;
      v_stock := v_prod_stock;
      v_name := v_prod_name;
    END IF;

    IF v_track AND COALESCE(v_stock, 0) < v_quantity THEN
      RAISE EXCEPTION 'Not enough stock for %', v_name;
    END IF;

    v_total := v_total + (v_sell * v_quantity);
    v_profit := v_profit + ((v_sell - v_buy) * v_quantity);
  END LOOP;

  IF p_paid < v_total THEN
    RAISE EXCEPTION 'Paid amount is less than total sale amount';
  END IF;

  INSERT INTO public.transactions (user_id, total, profit, paid)
  VALUES (auth.uid(), v_total, v_profit, p_paid)
  RETURNING id INTO v_transaction_id;

  FOR v_item IN SELECT value FROM jsonb_array_elements(p_items) LOOP
    v_quantity := (v_item->>'quantity')::numeric;
    v_product_id := (v_item->>'product_id')::uuid;
    v_variant_id := NULLIF(v_item->>'variant_id','')::uuid;

    SELECT name, selling_price, buying_price
      INTO v_prod_name, v_prod_sell, v_prod_buy
      FROM public.products
     WHERE id = v_product_id AND user_id = auth.uid();

    IF v_variant_id IS NOT NULL THEN
      SELECT name, selling_price, buying_price
        INTO v_var_name, v_var_sell, v_var_buy
        FROM public.product_variants
       WHERE id = v_variant_id AND product_id = v_product_id AND user_id = auth.uid();
      v_sell := v_var_sell;
      v_buy := v_var_buy;
      v_name := v_prod_name || ' - ' || v_var_name;
      v_variant_name := v_var_name;
    ELSE
      v_sell := v_prod_sell;
      v_buy := v_prod_buy;
      v_name := v_prod_name;
      v_variant_name := NULL;
    END IF;

    INSERT INTO public.transaction_items (transaction_id, product_name, quantity, price, cost, variant_id, variant_name)
    VALUES (v_transaction_id, v_name, v_quantity, v_sell, v_buy, v_variant_id, v_variant_name);

    IF v_track THEN
      IF v_variant_id IS NOT NULL THEN
        UPDATE public.product_variants
           SET stock = GREATEST(0, COALESCE(stock,0) - v_quantity)
         WHERE id = v_variant_id AND user_id = auth.uid();
      ELSE
        UPDATE public.products
           SET stock = GREATEST(0, COALESCE(stock, 0) - v_quantity)
         WHERE id = v_product_id AND user_id = auth.uid();
      END IF;
    END IF;
  END LOOP;

  RETURN v_transaction_id;
END;
$$;

-- ---------------------------------------------------------------------
-- Function privileges (lock down SECURITY DEFINER / internal helpers)
-- ---------------------------------------------------------------------
REVOKE ALL ON FUNCTION public.update_updated_at_column() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.track_product_changes() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.log_product_history() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.sync_gcash_wallet() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.ensure_gcash_settings(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.gcash_wallet_delta(text, numeric) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.process_pos_sale(numeric, jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_best_sellers() FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.gcash_wallet_delta(text, numeric) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.process_pos_sale(numeric, jsonb) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_best_sellers() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.ensure_gcash_settings(uuid) TO service_role;

-- ---------------------------------------------------------------------
-- Storage: product-images bucket (public read by URL, owner-scoped list)
-- ---------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES ('product-images', 'product-images', true)
ON CONFLICT (id) DO UPDATE SET public = true;

CREATE POLICY "Owners can list own product images" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'product-images' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Users upload own product images" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'product-images' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Users update own product images" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'product-images' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Users delete own product images" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'product-images' AND auth.uid()::text = (storage.foldername(name))[1]);
