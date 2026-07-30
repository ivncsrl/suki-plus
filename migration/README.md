# Migrating to your own Supabase + Vercel

## Files here
- `0001_init.sql` — complete schema: tables, indexes, GRANTs, RLS policies, all 9 functions, triggers, and the `product-images` bucket + storage policies.
- `scripts/import-data.mjs` — loads the JSON export into your project in FK-safe order.
- `scripts/migrate-storage.mjs` — copies bucket files across and rewrites `products.image_url`.
- `../vercel.json` — Vite build + SPA rewrite so `/gcash`, `/sales` etc. don't 404 on refresh.

## Data export (already generated)
All 10 tables were exported to `suki-export/*.json` (products 618, transactions 2,820, transaction_items 5,471, product_history 481, expenses 68, gcash 14+1, profiles 1). Download them and keep them next to the scripts.

## Steps

1. **Auth users first.** Run `0001_init.sql` in your new project's SQL editor. Then migrate `auth.users` preserving ids — every table FKs to it and RLS keys off `auth.uid()`. If ids can't be preserved, remap `user_id` in the JSON files before importing and have users reset passwords.

2. **Import data:**
   ```
   TARGET_URL=https://<ref>.supabase.co TARGET_SERVICE_KEY=<service_role> \
     node migration/scripts/import-data.mjs ./suki-export
   ```
   The script restores GCash wallet balances after the sync trigger runs, so they won't double count.

3. **Storage:**
   ```
   SOURCE_URL=... SOURCE_SERVICE_KEY=... TARGET_URL=... TARGET_SERVICE_KEY=... \
     node migration/scripts/migrate-storage.mjs
   ```

4. **Edge functions:** `supabase functions deploy search-product-images import-image-from-url --project-ref <ref>`, then set `GOOGLE_SEARCH_API_KEY` and `GOOGLE_SEARCH_ENGINE_ID` as function secrets. Neither function needs `LOVABLE_API_KEY`.

5. **Point the app at the new project:** set `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_SUPABASE_PROJECT_ID` in `.env` and in Vercel → Settings → Environment Variables (Production + Preview). Regenerate `src/integrations/supabase/types.ts` against the new project.

6. **Vercel:** redeploy. Add the Vercel domain to your Supabase Auth → URL Configuration (site URL + redirect URLs), or sign-in and password reset will bounce.

## One bug found while dumping the schema
The live `product_history.change_type` check only allows `price` and `restock`, but `log_product_history()` also writes `delete` and `restore` — so soft-deleting a product errors on the current backend. `0001_init.sql` widens the check to all four values, which fixes it in the new project.
