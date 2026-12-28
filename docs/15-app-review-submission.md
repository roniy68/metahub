# Meta App Review submission runbook (P-E)

Date: 2026-12-28 (live status verified 2026-12-29)
Companion docs: `04-meta-integration.md`, `07-meta-backend-architecture.md`, `12-golive-operations.md`, `13-privacy-policy-draft.md`, `16-embedded-signup-setup.md`, `18-stripe-golive-runbook.md`.
Audience: whoever submits the Meta app for review (Business / Advanced Access owner).

Everything below reflects the code as it exists in both repos:
- Frontend: `/home/ahr/metahub` (Next.js 16 App Router, branch `STAG`)
- Backend: `/home/ahr/cw/apps/workshop` (Frappe, branch `complete-package-v1`)

## Live status (verified 2026-12-29 against `CW Meta Integration Settings`)

| Item | State |
|---|---|
| App ID | `928897920242186` (configured; app IDs are public identifiers) |
| App secret / access token / webhook verify token | All set (32 / 200 / 40 chars; values never leave the ERP — only booleans surface via `/meta/golive`) |
| Graph API version on settings | `v20.0` (align with the approved Graph version after review, per §5.8) |
| Business verification | Complete per owner (MTA business verified; one app created; WhatsApp test completed) |
| System User token | Not yet stored — save it from Go-Live Control (`/meta/golive`, write-only field) |
| Embedded signup | Not activated (`embedded_config_id` empty) — see `16-embedded-signup-setup.md` |
| Go-Live Control page | Available for pre-submission verification (backend `workshop.api.meta_golive`, 22 tests) |

Remaining before submission is **console-only work by the owner**: record screencasts (§2), paste use-case texts (§3), toggle permissions live (§5), add reviewer test users (§5.6).

---

## 1. Prerequisites (blocked without these)

| Prerequisite | Status | Where to prove it |
|---|---|---|
| Business verification complete | Required | business.facebook.com/settings → Security Center |
| Domain verification (TXT record) | Required for webhook/embedded flows | Business Settings → Domains |
| Public privacy policy URL | Exists | `app/privacy-policy/page.tsx` (P-H), draft text in `13-privacy-policy-draft.md` |
| Public terms of service URL | Exists (draft) | `app/terms/page.tsx`, content in `lib/content/terms.tsx` — placeholders must be resolved by counsel like the privacy policy |
| Public data-deletion request page | Exists | `app/data-deletion/page.tsx` → `/api/meta/data-deletion-request` → `workshop.api.meta_deletion.request_user` (guest-accessible) |
| Data-deletion callback route | Exists | `app/api/meta/data-deletion/route.ts` (public in `proxy.ts`; acknowledges 200, logs field names only — never identifiers) |
| Webhook signature verification | Implemented backend-side | `crm_meta._valid_signature` (HMAC-SHA256 over raw body, `hmac.compare_digest`) |
| App Review consent / use-case description | To write | see §3 |

## 2. Permissions to request (and why Meta asks for screencasts)

Request only what the product uses. Each permission below maps to a real feature in the repos; Meta reviewers can verify each claim against a screencast, so record one per permission group:

| Permission | Feature it unlocks | Screencast to record |
|---|---|---|
| `pages_messaging` + `pages_read_engagement` | WhatsApp/Messenger inbox (`app/(app)/meta/inbox`, `components/meta/inbox-client.tsx`) | Send + receive a message end-to-end |
| `whatsapp_business_messaging` | WhatsApp Cloud API send/template (`lib/meta/client.ts`, broadcast dispatch) | Template send via API |
| `business_management` | Embedded signup onboarding (`components/meta/embedded-signup-card.tsx`) | Complete an embedded signup connect |
| `ads_management` (if running the ads manager) | Ads manager tab (`app/(app)/meta/ads`) | Create/pause a campaign |
| `catalog_management` (if using commerce) | Catalog manager tab | Sync a product |
| `pages_show_list`, `pages_read_engagement` | App-profile / connection status widgets | Show connection status page |

Rules that apply to every screencast:
1. Show the **real production UI** (or a staging URL the reviewer can visit), not mockups.
2. Show a logged-in state that proves the permission works (e.g. an actual inbox conversation), not a settings page.
3. Keep each screencast under 2 minutes; Meta truncates long videos.
4. Use test users / test numbers where the permission supports it, and say so in the use-case text.

## 3. Use-case / consent text template

For each permission, Meta asks "How do you use this information?" Write it in first person plural, name the data, name the feature, name the retention:

> We use {permission} to power {feature} in MetaHub, a workshop management tool for our own business and its clients. We access only the minimum data needed ({data list}), store it in our own Frappe ERP scoped per company/shop, retain message payloads for {retention_days} days (default 730; the retention cron `workshop.services.meta_retention.enforce_retention` deletes older rows daily), and honour data-subject deletion requests via the public page at {privacy-policy-url}/data-deletion.

## 4. Data handling answers (copy-paste)

- **Privacy policy URL**: the public page (`/privacy-policy`).
- **Data deletion**: public request page (`/data-deletion`) → guest whitelisted ERP method `workshop.api.meta_deletion.request_user` (consent required, Redis TTL rate limit 5/hour per IP+email, ticket `MDR-…` created). Signature-verified callbacks complete erasure via `workshop.api.meta_deletion.process_signed_request` (HMAC-SHA256, `hmac.compare_digest`; bad signature → 403, nothing stored). Erasure pipeline: `workshop/services/meta_erasure.py` (Contact + Push Subscription deleted; Conversation/Message/Interaction/Lead Event/WhatsApp Log/Call Note anonymised in place, aggregates kept).
- **Retention**: `CW Meta Integration Settings.retention_days` (default 730; 0 disables) enforced by the daily cron registered from `workshop/install.py` (`ensure_retention_cron`).
- **Storage**: secrets (app secret, access tokens) live only in Frappe doctypes (`CW Meta Integration Settings`, `CW Meta Connection`) as Password fields; never in browser storage, never logged.

### 4.1 Advanced Access data-handling questionnaire (console answers)

Meta shows these four questions when you click **Get Advanced Access** (e.g. on
`public_profile` for Facebook Login for Business). They are a legal statement —
answer truthfully. The same guidance ships in the in-app overlay
(`components/meta/dev-console-guide.tsx`, step "Request Advanced Access + answer
the data-handling questionnaire"):

| Question | Recommended answer |
|---|---|
| Do you have data processors/service providers with access to Platform Data? | **Yes** — then list every real vendor: hosting provider (Vercel for MetaHub), the server hosting the Frappe ERP/DB, and any email/messaging processor actually used. Only list providers you use. |
| Who is the person/entity responsible for all Platform Data (data controller)? | The **registered legal entity** that owns the Meta business portfolio — company name, not an individual employee. |
| Country of the entity / where you operate | The entity's registration country (e.g. Bangladesh). Must match the Business Manager registration. |
| Provided user personal data to public authorities in response to national security requests in the past 12 months? | Truthfully — **"No"** if you never received/responded to one. Never select a count you cannot evidence; Meta can revoke Advanced Access for misrepresentation. |
| Which policies/processes are in place for public-authority requests? (check all) | Check only what genuinely exists. Adopt these four first (a one-page internal policy suffices), then tick exactly them: required legality review of each request; provisions to challenge unlawful requests; data-minimization policy; documentation of requests + responses/legal reasoning. |

## 5. Submission checklist

1. App Dashboard → App Review → toggle each permission **On** (Live).
2. Business verification green; domain verified.
3. Privacy policy + terms + data-deletion pages reachable at the production URL (no auth wall — all three are in `proxy.ts` PUBLIC_PATHS). Register the URLs in the Meta console: App dashboard → Settings → Basic (privacy policy URL, terms of service URL) and App Review → User Data Deletion. The **How do I set up my own Meta app?** overlay in the Setup wizard carries copy-ready chips for all three.
4. Record screencasts per §2; upload against each permission.
5. Submit use-case text per §3 for each permission.
6. Add test users (Admin role) + test app roles so reviewers can log in.
7. Submit. Track status in App Dashboard → App Review; typical turnaround days-to-weeks.
8. After approval: re-check `graph_api_version` on `CW Meta Integration Settings` matches the approved Graph version, then complete embedded signup per `16-embedded-signup-setup.md`.

## 6. What must NOT be exposed during review

- No app secret, access token, or webhook verify token in any screencast, screenshot, or use-case text.
- The deletion callback route logs field names only — keep it that way (`app/api/meta/data-deletion/route.ts`).
- `get_embedded_config()` returns only `{enabled, config_id, app_id, version?}` — public identifiers only; the secret never leaves the ERP.