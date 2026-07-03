CREATE OR REPLACE FUNCTION public.get_best_sellers()
RETURNS TABLE(name text, quantity numeric, revenue numeric)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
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

GRANT EXECUTE ON FUNCTION public.get_best_sellers() TO authenticated;