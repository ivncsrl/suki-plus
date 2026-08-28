# Fix: app stuck on "Loading..."

## What I found

The app code is fine — the backend's API layer is not responding.

- Loading the app in a browser shows the top bar and bottom nav, but the page body stays stuck on "Loading..." forever, because the sign-in session check never returns.
- Your console error (`AuthRetryableFetchError`, gateway timeout) matches this.
- Direct checks against the backend:
  - auth health endpoint: responds instantly
  - auth sign-in endpoint: hangs, no response after 25s (3/3 attempts)
  - database REST endpoint: hangs, no response after 25s (3/3 attempts)
- The status check reports the backend as healthy, so this is a stuck API layer rather than a paused or misconfigured project. App config (backend URL and public key) is present and correct.

## Proposed fix

1. Restart the Lovable Cloud backend (approval required; the backend is unavailable for a couple of minutes during the restart).
2. Poll the backend status until it reports healthy again.
3. Re-run the same direct checks (auth sign-in endpoint + database read) to confirm they respond quickly instead of hanging.
4. Reload the app in a browser and confirm the dashboard renders with real data instead of "Loading...".

## If the restart does not fix it

No code change would help in that case — the next step would be reporting the backend outage rather than editing the app. I would also add a safety net so the app fails visibly instead of hanging forever: a timeout on the initial session check in the auth provider so it drops out of the loading state and shows the sign-in screen or an error message when the backend is unreachable.

## Technical notes

- Verified: `.env` has `VITE_SUPABASE_URL` / `VITE_SUPABASE_PUBLISHABLE_KEY`; `src/integrations/supabase/client.ts` is unmodified.
- Root cause of the infinite spinner in `src/hooks/useAuth.tsx`: `getSession()` never resolves while the auth endpoint hangs, so `loading` stays `true` and `ProtectedRoutes` renders the loader.
- Optional hardening (step in "If the restart does not fix it"): wrap the initial `getSession()` in a ~8s timeout and set `loading` to `false` on timeout.
