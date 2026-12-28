# Stripe billing go-live runbook (P-F)

Date: 2026-12-29
Audience: whoever activates paid plans for MetaHub.
Code: `workshop/api/meta_billing.py` (backend), `app/(app)/meta/billing` + `components/meta/billing-client.tsx` (frontend), Go-Live Control billing check (`/meta/golive`).

All keys are stored **server-side only**, in the Frappe Single doctype `CW Meta Billing Settings`:

| Field | Type | Notes |
|---|---|---|
| `stripe_mode` | Select | `test` / `live` (as defined in the doctype) |
| `stripe_secret_key` | Password (write-only) | `sk_test_…` / `sk_live_…` |
| `stripe_publishable_key` | | `pk_test_…` / `pk_live_…` — publishable, but still never rendered to clients by this app |
| `stripe_webhook_secret` | Password (write-only) | `whsec_…` from the Stripe webhook endpoint |
| `plans` | Small JSON | Plan definitions incl. `stripe_price_id` |

There is **no whitelisted API that reads these keys back** — `get_status` only exposes the `stripe_configured` 0/1 flag. That is intentional; keep it that way.

## 1. Stripe account setup (dashboard.stripe.com)

1. Activate the account (business details, payout bank, statement descriptor).
2. **Products & prices**: create one price per plan the frontend should offer (recurring, monthly). Copy each `price_…` ID.
3. **Webhook endpoint**: Developers → Webhooks → Add endpoint:
   - URL: `https://continental-motor.com/api/method/workshop.api.meta_billing.stripe_webhook`
     (derived from the site's public URL; `_callback_url`-style derivation uses `workshop_public_url` — keep it in sync if the ERP domain changes.)
   - Events: at minimum `checkout.session.completed`, `checkout.session.expired`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid`, `invoice.payment_failed`.
     The current receiver (`stripe_webhook`) **verifies the signature and appends a deduped log row** (`CW Meta Webhook Event`) — it does not yet mutate subscriptions. That is fine for go-live: billing entitlement stays ERP-side via checkout success; wire event-driven state changes later if needed.
   - Copy the signing secret `whsec_…`.
4. Keep **test mode** on until §4 passes; flip the toggle only at cutover.

## 2. Enter keys into Frappe

Preferred: Frappe desk → search "CW Meta Billing Settings" → fill fields → Save.
If desk access is restricted, use the bench (never paste keys into shell history files that get committed):

```bash
cd ~/cw
bench --site cw.dotech.biz execute frappe.client.set_value \
  --kwargs "{'doctype': 'CW Meta Billing Settings', 'name': 'CW Meta Billing Settings', 'fieldname': 'stripe_secret_key', 'value': 'sk_live_…'}"
```

Repeat for `stripe_webhook_secret`. Password fields are write-only through `get_value` (masked) — verify set-ness by length in the DB, not by reading values:

```sql
SELECT CHAR_LENGTH(value) FROM tabSingles WHERE doctype='CW Meta Billing Settings' AND fieldname='stripe_secret_key';
```

## 3. Configure `plans` JSON

`plans` is a JSON list; each entry: `{id, name, price_monthly, currency, interval, stripe_price_id, default, limits:{messages, broadcasts, calls, ai_requests}}`.
- `id` is what the frontend sends as `plan_id` to `create_checkout`.
- `stripe_price_id` must match the price created in §1.2 (same mode: test vs live).
- `limits` feed usage metering (`meta_billing.get_status` usage vs limits, rendered by `components/meta/billing-client.tsx`).
- Mark exactly one entry `"default": 1`.

## 4. Verification (test mode first)

1. Go-Live Control (`/meta/golive`, Meta Manager) — the **Stripe billing configured** check must flip to ok (it reads `meta_billing.get_status().stripe_configured`).
2. Billing page (`/meta/billing`) — badge shows "Stripe connected"; plan list renders.
3. **Upgrade** → Stripe checkout opens in test mode → complete with test card `4242 4242 4242 4242` → success redirect returns to the app.
4. **Manage subscription** → Stripe customer portal opens.
5. Stripe dashboard → Webhooks → the endpoint shows 200 deliveries for the test events; `CW Meta Webhook Event` rows appear (deduped by payload hash).
6. Usage metering: send a few messages/broadcasts and confirm `get_status().usage` counts move against `limits`.

## 5. Live cutover

1. Flip Stripe dashboard to **live mode**; recreate products/prices and the webhook endpoint in live mode (separate `sk_live_…`, `whsec_…`, `price_…`).
2. Update all five fields in `CW Meta Billing Settings` (mode, secret, publishable, webhook secret) and rewrite `plans` with live `stripe_price_id`s.
3. Re-run §4 steps 1–5 in live mode with a real card (then refund/void the test charge).
4. Confirm Go-Live billing check stays ok and the frontend Billing page shows live plans.

## 6. Security rules (do not break)

- Keys only in Frappe Password fields; never in env vars, never in `NEXT_PUBLIC_*`, never in client components, never logged.
- The frontend never sees the secret: `billing-client.tsx` only consumes `{stripe_configured, plan, usage, limits, checkout_url, portal_url}`.
- Webhook signature verification is constant-time (`hmac.compare_digest`) with a 300 s tolerance — keep `_verify_stripe_signature` as-is.
- Bad signature/unconfigured secret → 403 and nothing stored. Do not relax these responses.