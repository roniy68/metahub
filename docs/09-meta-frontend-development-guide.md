# MetaHub Meta frontend development guide

This guide lets a frontend developer build against this repository without reading the Frappe app. Backend truth is summarized in `docs/07-meta-backend-architecture.md`; exact request/response contracts are in `docs/08-meta-api-catalog.md`.

## 1. Non-negotiables

- Browser code calls only same-origin `/api/...` routes. Never call `ERP_BASE_URL`, `graph.facebook.com`, or Frappe directly.
- No new environment variables, no `NEXT_PUBLIC_*`, no JWT, no browser token storage.
- Session is the HttpOnly `sid` cookie. CSRF is forwarded automatically by `apiRequest()` for mutations.
- Company context is `cw_company` / `X-CW-Company`; it is a UI hint. Frappe validates the real scope.
- Role labels in this app are `Meta Manager` and `Meta Agent`. Server guards are final.
- Never render app secrets, tokens, webhook verify tokens, or raw cookies in the UI.

## 2. Where to put code

| Need | File |
|---|---|
| New BFF endpoint | `app/api/meta/<feature>/route.ts` using `proxyErpJson`. |
| Upstream method path | `ERP_METHODS` in `lib/config.ts`; never inline a method path in a component. |
| Typed browser call | `lib/meta/client.ts` (`metaApi`) or `apiRequest<T>()` for one-offs. |
| Shared DTO | `lib/types.ts`. |
| Workspace UI | `components/meta/meta-workspace.tsx` or a new component under `components/meta/`. |
| Protected route | `app/(app)/meta/**`; role guard in `app/(app)/meta/layout.tsx`. |
| Navigation entry | `lib/navigation.ts` only. |

## 3. Calling the BFF

```ts
import { apiRequest, buildQuery } from '@/lib/api/client'

const threads = await apiRequest<{ data: MetaConversationThread[]; total: number }>(
  `/api/meta/threads?${buildQuery({ page: 1, page_size: 50 })}`,
)
```

For mutations, `apiRequest()` attaches CSRF from memory after `/api/auth/csrf` has initialized. The BFF route validates the body with Zod and performs the same-origin check.

Preferred typed form:

```ts
import { metaApi } from '@/lib/meta/client'

const status = await metaApi.status({ company })
const result = await metaApi.loadAll({ company, backfill: 1 })
```

## 4. Company context

- Read server-side company from `cw_company` cookie if needed.
- Client components should accept `company` from the server or read it from the session context; do not infer authority from it.
- `proxyErpJson` injects company for routes configured with `includeCompany: true`. Do not manually add ERP auth headers.

## 5. Connect Facebook flow

Use this exact URL contract:

```text
/meta?connected=1&company=<company>&connection=<connection>&notice=<message>
```

State machine:

1. User enters an account name and clicks **Connect Facebook**.
2. Call `POST /api/meta/connect/start` with `{ company, name, return_to: window.location.origin }`.
3. `window.location.assign(result.url)`.
4. Meta redirects to the backend callback, which redirects back to the URL above.
5. On `connected` in the query string, call `GET /api/meta/load-all?company=...&backfill=1`.
6. Clear the query string with `router.replace('/meta?tab=overview')`.
7. Refresh status, inbox, and leads from the `loadAll` result.

`return_to` must be the current app origin. A mismatched origin fails with `META_RETURN_URL_INVALID`.

Do not create a second OAuth state manually with `/api/meta/oauth/start` unless you are implementing the legacy single-account setup UI.

## 6. Load-all shape

`GET /api/meta/load-all` is the fastest way to hydrate the Overview tab:

```ts
type LoadAll = {
  company: string
  status: {
    oauthAvailable: boolean
    authorizationConfigured: boolean
    connections: Array<{ id: string; name: string; status: string; tokenConfigured: boolean; channelCount: number }>
    channels: Array<{ id: string; name: string; type: string; status: string; enabled: boolean }>
    capabilities: string[]
    webhookHealth: Record<string, unknown>
    setup: Record<string, boolean>
  }
  connections: Array<{ id: string; name: string; status: string; tokenConfigured: boolean; channelCount: number }>
  channels: Array<{ id: string; name: string; type: string; status: string; enabled: boolean }>
  inbox: {
    threads: MetaConversationThread[]
    threadTotal: number
    leads: MetaLeadEvent[]
    leadTotal: number
  }
  webhook: Record<string, unknown>
  backfill: { attempted: number; imported: number; skipped: number } | null
}
```

Example payload:

```json
{
  "company": "Asian Holdings",
  "status": {
    "oauthAvailable": true,
    "authorizationConfigured": true,
    "connections": [{ "id": "conn1", "name": "Main Facebook", "status": "Connected", "tokenConfigured": true }],
    "channels": [{ "id": "chan1", "name": "Continental Motors", "type": "Facebook Page", "status": "Connected", "enabled": true }],
    "capabilities": ["messaging", "lead_ads", "ads_insights"],
    "webhookHealth": { "configured": true },
    "setup": { "appProfile": true, "loginConfiguration": true, "webhook": true }
  },
  "connections": [{ "id": "conn1", "name": "Main Facebook", "status": "Connected", "tokenConfigured": true, "channelCount": 3 }],
  "channels": [],
  "inbox": { "threads": [], "threadTotal": 12, "leads": [], "leadTotal": 4 },
  "webhook": { "configured": true },
  "backfill": { "attempted": 2, "imported": 18, "skipped": 0 }
}
```

## 7. Unified inbox UI contract

Use these BFF routes; they already exist but need typed wrappers in `metaApi`:

| UI action | Call |
|---|---|
| Load threads | `GET /api/meta/inbox/conversations?company=...&status=Open&page=1` |
| Open thread | `GET /api/meta/inbox/conversations/detail?conversation=<id>` |
| Send text | `POST /api/meta/inbox/messages/send` with `{ conversation, message }` |
| Send template | `POST /api/meta/inbox/messages/send` with `{ conversation, template_name, language_code, components }` |
| Change status | `POST /api/meta/inbox/conversations/status` with `{ conversation, status }` |
| Assign | `POST /api/meta/inbox/conversations/assign` with `{ conversation, assigned_to? }` |
| Load contacts | `GET /api/meta/inbox/contacts?company=...&search=...` |
| Save contact | `POST /api/meta/inbox/contacts/save` with contact fields |
| Set tags | `POST /api/meta/inbox/contacts/tags` with `{ contact, tags }` |
| Webhook log | `GET /api/meta/events?company=...&status=Failed` |
| Replay webhook | `POST /api/meta/events/retry` with `{ event, company }` |

Thread list item:

```json
{
  "id": "conv1",
  "conversationKey": "chan1:conv-101",
  "company": "Asian Holdings",
  "channel": "chan1",
  "channelType": "Facebook Page",
  "contact": "ct1",
  "externalConversationId": "conv-101",
  "status": "Open",
  "priority": "Normal",
  "assignedTo": "user@example.com",
  "tags": ["service"],
  "unreadCount": 2,
  "lastMessageAt": "2026-12-18 10:15:00",
  "lastMessage": "I need a quote"
}
```

Detail response adds `contact` and `messages: { data, total, page, pageSize }`.

Statuses are exactly `Open`, `Pending`, `Resolved`, `Archived`.

## 8. Other feature contracts

| Feature | BFF | Notes |
|---|---|---|
| Ads insights | `/api/meta/insights` | Read only. Never expose raw token. |
| Ad status/budget | `/api/meta/ads/update` | Requires `reason` and `confirm: true`. |
| Catalogue product | `/api/meta/catalog/save` | Requires `reason` and `confirm: true`. |
| Publishing | `/api/meta/publish` | Requires `reason`, `confirm: true`, and content. Facebook Page or Instagram only. |
| Comment reply | `/api/meta/comments/reply` | Agent allowed. |
| Direct message | `/api/meta/messages/send` | Agent allowed; use inbox send for unified threads. |
| History sync | `/api/meta/history/sync` | Manager only; `limit` 1–100. |
| Lead management | `/api/meta/leads`, `/api/meta/leads/create`, `/api/meta/leads/assign` | Lead Ads only. |

## 9. Error handling

```ts
import { getApiErrorCode, getApiErrorMessage } from '@/lib/api/client'

try {
  await metaApi.publishPost(payload)
  toast.success('Published')
} catch (error) {
  const code = getApiErrorCode(error)
  if (code === 'META_CONFIRMATION_REQUIRED') setConfirm(true)
  else if (code === 'META_REAUTH_REQUIRED') setNotice('Reconnect this account.')
  else setNotice(getApiErrorMessage(error))
}
```

BFF failures are `{ error: string, code?: string, fields?: Record<string, string> }`; `apiRequest()` converts them to `ApiRequestError`. Do not parse ERP responses manually. Never log raw error objects that might contain upstream details.

## 10. What is ready and what is not

Ready now:

- Login/session, Meta role guard, workspace shell, overview tab.
- Connect Facebook per company, OAuth callback, load-all, callback hydration.
- All BFF routes listed in `docs/08-meta-api-catalog.md`.
- Backend connect/load, unified inbox, webhook log/retry, publishing, ads, catalog, messaging.

Frontend work remaining:

- Typed `metaApi` wrappers and DTOs for inbox/events.
- Replace `app/(app)/meta/inbox/page.tsx` redirect with a real inbox page.
- Contacts and webhook-event screens.
- Automation/broadcast builder UI (planned in `docs/05-meta-automation-plan.md`; backend contract still pending).

## 11. Verification before finishing UI work

```bash
cd /home/ahr/metahub
npm run typecheck
npm run lint
npm run build
```

Security check: no `NEXT_PUBLIC_*`, no ERP URL in client code, no token in storage, no direct cross-origin fetch, all mutations go through a Zod-validated BFF route with CSRF and role checks.
