# Vercel deployment runbook — metahub frontend

Date: 2026-12-29
Audience: whoever deploys and operates MetaHub in production.
Companion docs: `12-golive-operations.md` (ops runbook), `15-app-review-submission.md`, `16-embedded-signup-setup.md`.

Topology (confirmed with product owner):

- **Frontend**: metahub (Next.js 16 App Router) → **Vercel**.
- **Backend**: Frappe `workshop` app → **already live in beta at `https://continental-motor.com`**.
- Browsers only ever call the frontend origin (same-origin `/api/*` BFF routes). The ERP is never called cross-origin from a browser, so **no browser CORS configuration is needed anywhere**.

## 1. Create the Vercel project

1. Vercel → Add New → Project → import the metahub git repository.
2. Framework preset: **Next.js** (auto-detected). Build command `npm run build`, output default.
3. Node.js runtime: Vercel defaults to 22.x, which matches the local dev environment (v22). No `engines` pin exists in `package.json`; if Vercel ever defaults to a different major, set it via Project Settings → General → Node.js Version.
4. Branch: deploy `STAG` (or promote to a production branch name later). Every push to the connected branch auto-deploys.

## 2. Environment variables (the only allowed one)

Project Settings → Environment Variables:

| Name | Value | Environments |
|---|---|---|
| `ERP_BASE_URL` | `https://continental-motor.com` | Production, Preview, Development |

Rules (AGENTS.md non-negotiables):

- **No other env vars.** No `NEXT_PUBLIC_*` (banned). No app-URL env — origin is derived from request headers (`lib/api/frappe.ts` → `requestOrigin()` reads `x-forwarded-host`/`x-forwarded-proto`, both set by Vercel).
- `lib/config.ts` falls back to `https://cw.elfbd.com` when `ERP_BASE_URL` is unset. That fallback is dev drift (flagged in `docs/12` §0) — **always set the var explicitly** so production never depends on the default.
- Set the var for all three environments; Preview deployments hit the same beta ERP.

## 3. Custom domain — strongly recommended

Add a custom domain under the **same registrable domain** as the ERP, e.g. `app.continental-motor.com`:

Vercel → Project Settings → Domains → add → follow DNS (CNAME `cname.vercel-dns.com` or apex A/AAAA per Vercel's instructions).

Why this matters: `forwardSetCookies()` (`lib/api/frappe.ts:53`) passes the ERP's `Set-Cookie` headers through verbatim. If Frappe's site config sets a `cookiedomain` (→ `Domain=continental-motor.com` attribute on `sid`), a browser **rejects** that cookie when the response comes from a different registrable domain (`*.vercel.app`). Same-registrable-domain hosting makes the cookie valid even with the attribute present.

If you must use `*.vercel.app`:

- Verified 2026-12-29: `cookiedomain` is **not set** in `sites/cw.dotech.biz/site_config.json`, so Frappe issues a host-only `sid` (no `Domain` attribute) — a host-only cookie forwarded by the BFF is stored against the Vercel origin and login works even cross-registrable-domain. Re-check after any Frappe upgrade or site-config change.
- Note this works only because every browser auth call goes through the frontend's own `/api/auth/*` + `/api/meta/*` BFF routes; nothing depends on ERP-origin cookies.

## 4. Meta console updates (after the domain is live)

The OAuth **redirect URI is derived from the ERP public URL, not the frontend**: `_callback_url()` (`crm_meta.py:121`) builds `{workshop_public_url}/api/method/workshop.api.crm_meta.oauth_callback`. So:

1. **App Dashboard → Settings → Basic**:
   - App Domains: add `app.continental-motor.com` (and the ERP domain).
   - Privacy Policy URL: `https://app.continental-motor.com/privacy-policy` (public route, no login wall — verified in `proxy.ts` PUBLIC_PATHS).
   - Data deletion callback / instructions URL: point at the frontend per `docs/12` §6 and `docs/15` (`/api/meta/data-deletion` is public; signature verification happens ERP-side).
2. **Valid OAuth Redirect URIs**: add `https://continental-motor.com/api/method/workshop.api.crm_meta.oauth_callback`.
3. After OAuth, the ERP redirects back to the frontend via `return_to`, validated against the forwarded app origin (`_valid_return_to`, `crm_meta.py`). This works cross-registrable-domain; same-domain is simply less fragile.
4. **Webhooks**: Meta POSTs webhooks to the URL configured for the app (ERP-side). The Go-Live Control page (`/meta/golive`) registers app-level webhook fields with one click; the callback endpoint stays on the ERP domain.
5. **Embedded signup**: needs the frontend domain in App Domains before `embedded_config_id` activation (see `docs/16`).

## 5. Frappe site config (backend side)

- `workshop_public_url` = `https://continental-motor.com` — **already set** in site_config.json (verified 2026-12-29); drives OAuth callback and lead-webhook URL derivation (`crm_meta.py:121`, `:195`).
- No CORS allow-list needed (no browser → ERP direct calls). Do not add one "temporarily"; the BFF pattern is the boundary.
- Production bench hardening (Redis queue, scheduler, rate limits) is tracked in `docs/12`.

## 6. Post-deploy smoke checklist

- [ ] `https://app.continental-motor.com/` redirects to `/login`.
- [ ] Login with ERP credentials succeeds; `sid` cookie appears **on the frontend origin** (check Domain attribute if using `*.vercel.app`).
- [ ] `/dashboard`, `/meta`, `/meta/golive` render for a Meta Manager; non-managers are blocked server-side (`requireRole`).
- [ ] Go-Live Control status checklist loads; **Verify app credentials** completes a live `debug_token` round-trip.
- [ ] `/privacy-policy` and `/data-deletion` are publicly reachable (no redirect to login).
- [ ] Company switcher lists companies; Meta connect flow round-trips through Meta OAuth and returns via `return_to`.
- [ ] `X-Frappe-CSRF-Token` mutations (webhook subscribe, System User token save) succeed — they require the same-origin + CSRF checks in `proxyErpJson`.
- [ ] Meta webhook delivery test: subscribe fields from Go-Live, send a test message, confirm the inbound log updates.

## 7. Rollback

Vercel keeps every deployment; rollback is instant (Deployments → ⋯ → Rollback to previous production). The frontend is stateless — no migration or data risk. Backend rollbacks are a Frappe bench matter (`docs/12`).

## 8. What is NOT part of this deployment

- No env vars added to code; no JWT/refresh tokens; no browser token storage (AGENTS.md).
- `proxy.ts` stays (Next.js 16 middleware replacement) — it is the coarse cookie gate; role authorization remains Frappe RBAC + `requireRole()`.
- The ERP beta at `continental-motor.com` is unchanged by the frontend deployment except for the site-config keys above.