# Move to your own Supabase + deploy on Vercel

Goal: recreate the full backend (schema, data, storage, functions, auth) in your own Supabase project, point the app at it, and get it building on Vercel — with all existing data preserved.

## What exists today

Live data in the current backend:

| Table | Rows |
| --- | --- |
| transaction_items | 5,471 |
| transactions | 2,820 |
| products | 618 |
| product_history | 481 |
| expenses | 68 |
| gcash_transactions | 14 |
| product_variants | 3 |
| profiles / gcash_settings | 1 each |

Also live: 9 database functions (POS sale processing, GCash wallet sync, best sellers, history triggers), RLS policies on every table, the public `product-images` storage bucket, 2 edge functions (`search-product-images`, `import-image-from-url`), auth users, and 3 secrets (`GOOGLE_SEARCH_API_KEY`, `GOOGLE_SEARCH_ENGINE_ID`, `LOVABLE_API_KEY`).

## Steps

### 1. Export from the current backend
You export the data yourself from the app: Cloud → Advanced settings → Export data. That produces the dump of all rows above. I cannot run a full dump from here.

Separately, I will generate a single `supabase/migrations/0001_init.sql` in the repo containing the complete schema: all tables, columns, defaults, foreign keys, GRANTs, RLS policies, the 9 functions, and the triggers that wire them up. That file is what you run against your new project first.

### 2. Recreate schema in your Supabase project
Run `0001_init.sql` in your project's SQL editor (or via the Supabase CLI). Then create the `product-images` storage bucket as public, with the same owner-scoped list policy the current bucket uses (I'll include those policies in the migration file).

### 3. Load the data
Restore your export into the new project, in FK order: profiles → products → product_variants → product_history → transactions → transaction_items → expenses → gcash_settings → gcash_transactions → notes.

Two things to watch, which I'll handle in the SQL I generate:
- Rows are keyed to `auth.users` ids. Auth users must be migrated first (Supabase supports auth schema import) or the ids won't resolve.
- The `sync_gcash_wallet` and product-history triggers fire on insert. The import script will disable them during load and re-enable after, so wallet balances and history aren't double-counted.

### 4. Storage files
Product images referenced by `products.image_url` live in the old bucket. I'll add a one-off script that lists every file in the old bucket, downloads it, and re-uploads it into the new project's bucket, then rewrites `image_url` values to the new project host.

### 5. Edge functions and secrets
Redeploy `search-product-images` and `import-image-from-url` to your project via the Supabase CLI. Set `GOOGLE_SEARCH_API_KEY` and `GOOGLE_SEARCH_ENGINE_ID` there. Note: `LOVABLE_API_KEY` is Lovable-specific — if any function path uses it, I'll flag it; currently the two functions use Google Search, so this shouldn't block you.

### 6. Point the app at the new project
Update `.env` (and Vercel env vars) to your project's `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_SUPABASE_PROJECT_ID`. Regenerate `src/integrations/supabase/types.ts` against the new project.

### 7. Vercel
Add `vercel.json` with the SPA rewrite (`/(.*)` → `/index.html`) so deep links like `/gcash` don't 404 on refresh. Build command `npm run build`, output `dist`, framework Vite. You add the three `VITE_*` env vars in Vercel → Settings → Environment Variables for Production and Preview, then redeploy.

Auth redirect URLs in your Supabase project must include the Vercel domain, otherwise sign-in and password reset bounce.

## What I need from you

- Your Supabase project URL and publishable (anon) key — safe to paste, they're public.
- Confirmation once the data export from Cloud is downloaded.
- Whether you want the Lovable Cloud backend kept as a fallback for a while or fully retired.

## Technical notes

- Auth user migration is the one step with no clean self-serve path: Supabase's `auth.users` can be moved with a targeted dump of the auth schema, preserving ids and password hashes. If that's not workable, the alternative is having users reset passwords, and remapping `user_id` on all tables to the new ids.
- Everything downstream of `auth.uid()` in RLS depends on those ids matching, so this must be verified before loading table data.
