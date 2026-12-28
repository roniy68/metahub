# Embedded signup setup (P-E)

Date: 2026-12-28
Companion docs: `15-app-review-submission.md`, `04-meta-integration.md`, `07-meta-backend-architecture.md`.
Audience: whoever onboards a customer's WhatsApp Business Account through Meta embedded signup.

Embedded signup lets a business connect its own WhatsApp Business Account (WABA) to MetaHub without manual token copy-paste: the browser drives Meta's FB SDK, receives a short-lived **code**, and the **exchange happens server-side in Frappe** — the app secret and the resulting access token never reach the browser.

---

## 1. Where secrets live

| Secret | Storage | Never goes to |
|---|---|---|
| Meta app secret | `CW Meta Integration Settings.app_secret` (Password field, Frappe singleton) | browser, logs, any API response |
| Embedded signup code | request body only, exchanged immediately | React state, storage, logs |
| Access token (after exchange) | `CW Meta Connection.access_token` (Password field), mirrored on `CW Meta Channel.access_token` | browser, logs |
| Graph API version | `CW Meta Integration Settings.graph_api_version` (default `v24.0`) | — |
| Retention window | `CW Meta Integration Settings.retention_days` (default 730; 0 disables the cron) | — |

No env vars are involved. Nothing is logged anywhere in the exchange path (`workshop/api/meta_onboarding.py` deliberately never interpolates transport exceptions, which can carry credential-bearing URLs).

## 2. One-time configuration

1. Create the embedded signup flow in Meta: Developers Console → your app → WhatsApp → **Embedded Signup** → create a flow; copy the **config ID** (a long hex string, sometimes called `embedded_signup config_id` / login configuration ID).
2. In Frappe, open **CW Meta Integration Settings** (singleton) and set:
   - `embedded_enabled` = 1
   - `app_id` = your Meta app ID (public identifier)
   - `app_secret` = your Meta app secret (**Password field — set once, stored Frappe-side only**)
   - `embedded_config_id` = the config ID from step 1
   - `graph_api_version` = e.g. `v24.0` (blank falls back to `v24.0`)
3. The app must have `business_management` + WhatsApp permissions approved (see `15-app-review-submission.md`) or the exchange will fail with a Meta permissions error.

`get_embedded_config()` only reports `enabled: true` when the toggle is on **and** both `app_id` and `embedded_config_id` are set — the browser never boots the SDK against an incomplete config.

## 3. Runtime flow (who calls what)

```
Browser (components/meta/embedded-signup-card.tsx)
  │ 1. GET  /api/meta/onboarding/embedded-config      (BFF, same-origin)
  │       → workshop.api.meta_onboarding.get_embedded_config
  │       → {enabled, config_id, app_id, version?}      (manager-guarded; secret never included)
  │ 2. lib/meta-sdk.ts loads https://connect.facebook.net/en_US/sdk.js,
  │    FB.init({appId, version}), FB.login({config_id, response_type:'code', ...})
  │ 3. Meta returns a short-lived code to the SDK callback (postMessage from
  │    facebook.com origins only — filtered in lib/meta-sdk.ts)
  │ 4. POST /api/meta/onboarding/embedded-exchange      (BFF, same-origin)
  │       → workshop.api.meta_onboarding.embedded_exchange({company, code})
  │ 5. Frappe exchanges the code server-side over Graph:
  │    GET https://graph.facebook.com/{version}/oauth/access_token
  │       ?client_id={app_id}&client_secret={app_secret}&code={code}
  │    then best-effort id resolution:
  │       me/businesses → business_id
  │       {business_id}/owned_whatsapp_business_accounts → waba_id
  │       {waba_id}/phone_numbers → phone_number_id
  │ 6. Token persisted on CW Meta Connection (+ CW Meta Channel row when
  │    waba_id and phone_number_id resolved); response to browser:
  │    {ok, business_id?, waba_id?, phone_number_id?, status, notes?}
```

Contract shapes (exact):

- `get_embedded_config()` → `{enabled: bool, config_id: str, app_id: str}` plus `version` key only when a Graph version is configured.
- `embedded_exchange(data={company, code?, auth_token?, response_uri?})` → `{ok, status, notes}` always; `business_id` / `waba_id` / `phone_number_id` keys appear only when Meta resolved them. Validation failures return HTTP 200 with `ok=false` and a sanitized `notes` string; permission failures raise through the manager guard (401 Guest / 403 non-manager).

Both methods are manager-guarded (`crm_meta._require_manager`): Administrator / System Manager or any MANAGER_ROLES holder; Guest gets 401.

## 4. Failure modes and what they mean

| `status` | Meaning | Fix |
|---|---|---|
| `disabled` | `embedded_enabled` off | set the toggle (settings singleton) |
| `not_configured` | `app_id` or `app_secret` missing | fill both in CW Meta Integration Settings |
| `failed` + Meta error text | code rejected / expired / permissions missing | re-run the SDK flow; codes are short-lived — exchange immediately. Check app permissions + business verification |
| `ok=true` but empty id keys | token valid, but `business_management` read failed (permission gap) | exchange still succeeded; ids can be resolved later from the connection's token. Not fatal |

Transport failures are sanitized server-side: the user-facing `notes` never contains URLs, codes, or secrets.

## 5. Verification after go-live

1. Complete a real embedded signup for a test WABA; confirm `CW Meta Connection` row exists (`Embedded Signup · {company}`) with status `Connected` and a non-empty `access_token` (Password field — do not screenshot it).
2. Send a test template message through the inbox to prove the token works.
3. Confirm no identifiers/secrets appear in bench error logs or browser devtools network responses for `/api/meta/onboarding/*`.
4. If Meta bumps the Graph version, update `graph_api_version` on the settings singleton — no code change, no deploy.