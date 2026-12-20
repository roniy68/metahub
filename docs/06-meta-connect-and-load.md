# Connect Facebook → load everything (contract)

This is the primary onboarding flow for MetaHub. A signed-in manager connects one or more
Facebook/Meta accounts to one company; callbacks return to this Next.js UI, which then loads all
imported assets, conversations, Lead Ads events, and status into the workspace.

## Flow

```
Login (Frappe sid cookie)
  → POST /api/meta/connect/start { company, name?, connection?, return_to }
  → Next BFF → workshop.api.crm_meta.connect_start
  → browser redirected to Facebook Login for Business
  → Facebook redirects to ERP /api/method/workshop.api.crm_meta.oauth_callback
  → token exchanged, assets imported, webhook subscriptions attempted
  → ERP redirects to {return_to}/meta?connected=1&connection=...&company=...
  → MetaWorkspace calls GET /api/meta/load-all?company=...&backfill=1
  → UI shows connections, channels, threads, leads, insights, webhook health
```

`return_to` is validated server-side against `X-CW-App-Origin` (set by the BFF from its own
request headers). Mismatched origins are rejected with `META_RETURN_URL_INVALID`. No app URL env
var is introduced.

## Multiple accounts per company

`CW Meta Connection` rows are company-scoped and uniquely named. `connect_start` with a new
`name` clones the shared `CW Meta App Profile` (App ID, App Secret, Login Configuration ID,
Graph version) into a new connection and starts a separate OAuth flow. Passing an existing
`connection` reconnects that account. `CW Meta Channel` rows carry the `connection`, so assets
from every connected account are aggregated by company in status, inbox, leads, and insights.

## Backend contract (Frappe)

### `POST workshop.api.crm_meta.connect_start`

Request: `company`, `name?` (new connection label), `connection?` (existing connection id),
`scopes?`, `return_to?`.
Response: `{ url, stateExpiresIn: 600, redirectUri, connection: { id, name, company, status } }`.
Errors: `META_APP_NOT_CONFIGURED`, `META_CREDENTIALS_INCOMPLETE`,
`META_LOGIN_CONFIGURATION_REQUIRED`, `META_RETURN_URL_INVALID`, `META_COMPANY_ACCESS_DENIED`.
Side effects: may insert a `CW Meta Connection`; caches one-time state
`cw_meta_oauth:<state>` for 600s with user, company, connection, return_to.

### `GET workshop.api.crm_meta.oauth_callback` (guest, Meta redirect)

Existing code exchange + asset import remains. After success it additionally attempts webhook
subscription for each imported channel (best effort; failures recorded in `last_error`) and
redirects to `return_to/meta` with `connected=1`. Without a valid `return_to`, it keeps the
existing HTML result page. State is always deleted on first use.

### `GET workshop.api.crm_meta.load_all`

Request: `company`, `backfill?` (default `false`).
Response:
```
{
  company,
  status: MetaIntegrationStatus,
  connections: [{ id, name, status, tokenConfigured, channelCount }],
  channels: MetaChannel[],
  inbox: { threads: MetaConversationThread[], total, leads: MetaLeadEvent[], leadTotal },
  webhook: { eventCount, lastEventAt, callbackUrl },
  backfill: { attempted, imported, skipped } | null
}
```
`backfill=1` runs bounded `sync_history` (max 25 items/channel) for connected channels, then
returns imported counts. Requires Meta Manager. Errors: `META_ACTIVITY_REQUIRED`,
`META_COMPANY_ACCESS_DENIED`. Side effects only when `backfill=1`.

## Frontend BFF contract

| Route | Method | Local ERP method | Roles |
|---|---|---|---|
| `/api/meta/connect/start` | POST | `workshop.api.crm_meta.connect_start` | Meta Manager |
| `/api/meta/load-all` | GET | `workshop.api.crm_meta.load_all` | Meta Manager |

Both use `proxyErpJson`; POST uses Zod validation and same-origin + CSRF. GET includes company
context. The BFF adds `X-CW-App-Origin` from its own request host/proto.

## UI acceptance criteria

1. Manager logs in, selects a company, sees existing connections and channels.
2. "Connect Facebook" creates/reuses a connection and redirects to Meta.
3. After Meta approval, browser returns to `/meta?connected=1&...` in this UI (not an ERP page).
4. Workspace auto-loads and shows every imported channel, thread, lead, and connection card.
5. "Add another account" creates a second connection for the same company; both appear together.
6. Failures show a visible message and a retry button; no token or secret is ever in the browser.

## Verification

Backend: `bench --site <site> migrate`; focused tests for `connect_start`, state validation,
callback redirect, `load_all`, multi-connection scoping; then full `workshop` suite.
Frontend: `npm run typecheck && npm run lint && npm run build`, then manual OAuth round-trip with
two accounts on one company.
