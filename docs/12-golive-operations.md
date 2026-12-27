# MetaHub go-live operations runbook (Phase 4)

Date: 2026-12-28
Companion docs: `11-gap-analysis-and-roadmap.md` (Phase 4), `04-meta-integration.md`, `07-meta-backend-architecture.md`.
Audience: whoever takes this product live — ops, backend, and frontend owners.

Every claim below was checked against the actual repos:
- Frontend: `/home/ahr/metahub` (Next.js 16 App Router)
- Backend: `/home/ahr/cw/apps/workshop` (Frappe)

Where the roadmap's Phase 4 assumptions diverge from the code, this doc says so explicitly (flagged **CONTRADICTS**).

---

## 0. Pre-flight inventory (what exists, what does not)

| Item | Status | Where |
|---|---|---|
| OAuth callback endpoint | Exists | `workshop.api.crm_meta.oauth_callback` (`crm_meta.py:654`) |
| Lead/webhook ingestion endpoint | Exists | `workshop.api.crm_meta.lead_webhook` (`crm_meta.py:1475`) |
| Webhook signature verification (main path) | **Already implemented** | `crm_meta.py:1124` (`_valid_signature`, HMAC-SHA256 over raw body, `hmac.compare_digest`) |
| Per-connection webhook verify token | Exists | `crm_meta.ensure_webhook_token` (`crm_meta.py:493`), 40-char hash stored encrypted |
| Webhook subscription to app fields | Exists | `crm_meta.subscribe_channel` (`crm_meta.py:~1020`) |
| Privacy policy page | **Does not exist yet** | `app/privacy-policy/page.tsx` is being built in parallel; draft at `docs/13-privacy-policy-draft.md` |
| Data-deletion callback route | **Does not exist yet** | `app/api/meta/data-deletion/route.ts` must be created before app review submission |
| Cron jobs | 1 entry, 3 jobs | `workshop/hooks.py:210-216` |
| `ERP_BASE_URL` | Default is `https://cw.elfbd.com` | `lib/config.ts:1` — known env drift (roadmap 0.4); production must set it explicitly |

---

## 1. Business verification (Meta Business Manager)

Advanced Access for most permissions below requires a verified business. Do this first — app review submission is blocked without it.

### Steps

1. Go to `business.facebook.com/settings` → **Security Center** → start **verification**.
2. Provide the **legal business name** exactly as registered (or a DBA you can evidence). Mismatch with the name on your phone/utility records is the #1 rejection cause.
3. Provide **business address** (must be a real registered address; P.O. boxes rejected), **phone** (verified via call/SMS code), and optionally website.
4. After business verification completes, **verify your domain**: Business Settings → Domains → Add → enter the domain (e.g. the apex domain shared by the Next.js app and the Frappe ERP) → add the DNS TXT record Meta provides → confirm. Domain verification is required for:
   - App Review submission (privacy policy + data deletion URLs must live on a verified domain).
   - Marketing API / ads features used against your own assets at scale.
5. Record the verification outcome in the connection settings; the workspace Overview page renders backend `setupSteps` (`crm_meta.integration_status`, `crm_meta.py:349-393`) which surfaces webhook/authorization readiness but **not** business verification state (roadmap Phase 2.8 noted this gap — still open).

### Common rejection causes (business verification)

- Legal name differs from the name on supporting documents.
- Address not resolvable / not in a supported region for the account.
- Domain DNS TXT record not propagated at review time (wait for TTL, re-check with `dig txt _domainconnect.example.com` style record Meta specifies).
- Requesting verification on a personal-profile-owned Business Manager instead of a proper portfolio.

**Checklist:** legal name matched to documents ☐ address verified ☐ phone verified ☐ domain TXT confirmed ☐ verification badge visible in Security Center ☐

---

## 2. App review for Advanced Access

### 2.1 What the product actually requests (verified against code)

**CONTRADICTS roadmap Phase 4 item 2 (partially):** the roadmap lists a fixed permission set as "the permissions the product uses." The backend does **not** request one fixed list. `META_DEFAULT_SCOPES = "public_profile"` (`crm_meta.py:36`), and scopes are passed **incrementally per connection** through `oauth_start` / `connect_start` (`crm_meta.py:554`, `:595`). The code comment at `crm_meta.py:583` states the all-in-one scope list deliberately produces Meta's "Invalid Scopes" page, so the product requests only the scopes a given feature needs. The capability map in `crm_meta.py:340-346` names the permission sets per feature.

The real inventory, grouped by feature (all found in `crm_meta.py:329-346`):

| Feature | Permissions the backend checks/requests | In roadmap list? |
|---|---|---|
| WhatsApp | `whatsapp_business_management`, `whatsapp_business_messaging`, `whatsapp_business_manage_events` | Roadmap omits `whatsapp_business_manage_events` — add it to review scope |
| Facebook Pages | `pages_show_list`, `pages_manage_metadata`, `pages_read_engagement` | Roadmap omits all three — add them |
| Messenger | `pages_messaging` (+ page trio above) | Yes |
| Instagram | `instagram_basic`, `instagram_manage_messages`, `instagram_content_publish` | Roadmap omits `instagram_basic` — add it |
| Lead Ads | `leads_retrieval`, `pages_manage_metadata` | Roadmap says "lead-gen reading" — the concrete permission is `leads_retrieval` |
| Ads / campaigns | `ads_read`, `ads_management` | Yes |
| Catalogues | `business_management`, `catalog_management` | Roadmap has `business_management`; omits `catalog_management` — add it |
| Page post publishing | `pages_manage_posts` — **NOT referenced anywhere in backend Python** | Roadmap lists it; see note below |
| Baseline identity | `public_profile` | — |

**Note on `pages_manage_posts`:** the product has a `publish_post` flow (`ERP_METHODS.metaPublishPost`, `crm_meta.py:1802` per roadmap 0.5), and publishing to a Page feed via Graph requires `pages_manage_posts` at the Meta level even though no Python code strings the permission name. Request it in App Review or accept that page publishing fails with a permission error at runtime. Decide deliberately; do not discover this during go-live.

**App-review reality check:** permissions like `pages_show_list`, `pages_read_engagement`, `instagram_basic`, `business_management`, `catalog_management`, `leads_retrieval`, `ads_read`, `ads_management` are standard/Advanced Access permissions; `whatsapp_business_messaging` requires App Review + a configured WhatsApp product on the app; `whatsapp_business_management` and `whatsapp_business_manage_events` require review for production use. Some advanced permissions also require business verification and, for WhatsApp, completion of the WhatsApp Business setup in the App Dashboard. Submit only what you can demonstrate working end-to-end in the screencast.

### 2.2 Per-permission screencast + justification templates

Meta requires, per permission: a screencast showing the permission **working in your product** as a real user, plus a written justification (typically ≤ a few hundred words). Template pattern for every permission:

> **Justification template (adapt per permission):**
> "[Product name] is an internal dashboard used by [company type] to manage their own Meta business assets. We request `<permission>` because our product calls `<Graph endpoint / feature>` to `<what the user does>`. The permission is used only for assets the business owner has authorized via OAuth; we never access third-party data without authorization. Screencast shows: login → connect Meta assets → `<feature working>`."

For each permission below: **screencast script outline** (what to show, in order) and **justification notes**.

#### `whatsapp_business_messaging`
- Screencast: login → connect WhatsApp channel → send an inbox reply to a real WhatsApp number → show delivery status update in the unified inbox (`meta_inbox` statuses arrive via webhook). Show the sent message on the phone.
- Justification: business owners reply to inbound customer messages and send approved template messages to opted-in customers from the MetaHub inbox/broadcast surfaces. Sent via Cloud API `/PHONE_NUMBER_ID/messages` only with a token the business owner authorized.

#### `whatsapp_business_management`
- Screencast: connect flow listing WABA phone numbers (`crm_meta.py:857` stores `wabaId`, `phone_number_id`, quality rating), Overview capability badge showing WhatsApp ready.
- Justification: required to discover the business's WhatsApp Business Account and phone numbers so the owner can select which number the dashboard manages; management calls (`subscribed_apps`, number status) use it.

#### `whatsapp_business_manage_events`
- Screencast: trigger a webhook event (send/receive a test message), show the event landing in the Webhook Events table and being processed (inbox update / automation reply).
- Justification: the product subscribes the WABA to webhook fields (`messages`, `message_status`) via `subscribe_channel`; this permission backs event delivery for the connected WABA. **Not in the roadmap list — include it.**

#### `pages_messaging`
- Screencast: connect a Facebook Page → send a Messenger reply from the inbox → show conversation thread.
- Justification: the unified inbox replies to Page conversations (Messenger) for businesses that own the Page; sending uses the Page access token from the owner's OAuth.

#### `pages_show_list`, `pages_manage_metadata`, `pages_read_engagement`
- Screencast: OAuth connect showing the Pages capability lighting up (`crm_meta.py:330`), Page asset import, feed/comments webhook events appearing.
- Justification: `pages_show_list` lists the owner's Pages for selection; `pages_manage_metadata` backs webhook subscription of Page fields (leadgen/feed/messages); `pages_read_engagement` reads page feed/comments for the inbox and comment-reply automation. Group them in one justification — Meta reviewers accept a combined narrative per product feature.
- **Not in the roadmap list — include all three or page subscription fails** (the error path at `crm_meta.py:1103` explicitly tells users to add `pages_show_list` + `pages_manage_metadata`).

#### `instagram_basic`, `instagram_manage_messages`, `instagram_content_publish`
- Screencast: connect Instagram Professional Account linked to a Page → comment received → automation/comment reply fires (`meta_automation` comment trigger) → publish a post (if `pages_manage_posts` granted).
- Justification: `instagram_basic` identifies the connected IG account; `instagram_manage_messages` receives/sends IG DMs via the linked Page token (`crm_meta.subscribe_channel` Instagram branch); `instagram_content_publish` publishes feed posts the business composes in MetaHub.
- Roadmap omits `instagram_basic` — include it.

#### `leads_retrieval` (+ `pages_manage_metadata` for webhook)
- Screencast: run a real Lead Ad form (or use a test form) → leadgen webhook payload arrives at `lead_webhook` → lead appears in the Leads tab.
- Justification: retrieves lead-gen form responses the business's own ads collected, delivered via the leadgen webhook field; the dashboard stores them as company-scoped lead events (`CW Meta Webhook Event`).

#### `ads_read`, `ads_management`
- Screencast: connect ad account → campaigns/insights tab shows real campaign rows (`asset_insights`); optionally pause/resume one campaign (`update_ad_object`).
- Justification: read campaign performance for the business's own ad accounts; management only for pausing/editing the business's own campaigns from the dashboard. Keep the write surface minimal in the screencast — reviewers scrutinize `ads_management` hardest.

#### `business_management` (+ `catalog_management`)
- Screencast: business asset discovery showing catalogue rows; create/update a catalogue product via the catalog surface.
- Justification: enumerates business-owned assets (catalogues, WABA, IG accounts) so owners can map them to companies; `catalog_management` writes catalogue products for WhatsApp commerce.
- Roadmap omits `catalog_management` — include it if the catalogue feature ships to customers.

#### `pages_manage_posts` (only if page publishing ships — see 2.1 note)
- Screencast: publish a post to a connected Page from the publish surface; show it live on the Page.
- Justification: creates posts on the business's own Page from the dashboard composer.

### 2.3 App review submission checklist

- ☐ Business verified (§1)
- ☐ Privacy policy URL live on the verified domain (`docs/13-privacy-policy-draft.md` → final)
- ☐ Data deletion callback URL live (§3)
- ☐ App Dashboard: add required products (WhatsApp, Messenger, Instagram) to the app
- ☐ OAuth redirect URI registered: the exact OAuth callback URL (§4)
- ☐ Screencasts recorded against a **production-mode** app (not dev mode — reviewers reject dev-mode screencasts showing "in development" banners)
- ☐ Justifications submitted per permission; use the app's own test business assets for the demo
- ☐ Data Use Checkup scheduled (annual, after approval)

---

## 3. Privacy policy + data deletion (app review blockers)

### 3.1 What Meta enforces

For any app handling other users' data in production, App Review requires:
1. A **publicly accessible privacy policy URL** (HTTPS, on the verified domain, no login wall).
2. A **data deletion mechanism**: Meta must be able to request deletion of a user's data. Two supported patterns:
   - **Deletion callback**: Meta POSTs a signed payload to your endpoint when a user requests deletion via the "Apps and Websites" / privacy settings flow; you must respond and actually delete.
   - Or app-review-described manual deletion instructions + a form URL. The callback is the stronger, required-for-advanced pattern.

### 3.2 The public privacy policy URL this app serves

Planned route: `app/privacy-policy/page.tsx` — **does not exist yet** (frontend building in parallel; draft content in `docs/13-privacy-policy-draft.md`). Public URL pattern once deployed:

```
https://<frontend-domain>/privacy-policy
```

It must be publicly reachable **without authentication** — verify it is NOT under `app/(app)/` (which inherits `requireUser()`); it belongs at the top level of `app/` like `app/not-found.tsx`. Add it to the App Dashboard "Privacy Policy URL" field and to the domain-verified host.

### 3.3 Data-deletion callback contract

Planned route: `app/api/meta/data-deletion/route.ts` — **does not exist yet; must be created before submission.**

Contract Meta enforces (standard Facebook data-deletion callback):
- Meta POSTs a JSON payload containing at minimum: `user_id`/`psid` (the user identifier), `appid`, `api_key`, `deleted_requests`/deletion timestamp, and a signed request. Meta signs with your App Secret; verification = HMAC of the raw body (same primitive the backend already uses for webhook signatures, `crm_meta.py:1124`).
- Respond HTTP 200 with the JSON body Meta expects (`{"result": "ok"}`-style per current Meta docs — confirm exact envelope against the "Deletion Callback" doc in the Meta App Review section at submission time; Meta has changed this envelope before).
- Must be idempotent and must not leak identifiers in logs.

### 3.4 Production hardening that remains (verified status)

**CONTRADICTS the task framing:** webhook signature verification is **already implemented** for the main ingestion path — `lead_webhook` checks `X-Hub-Signature-256` against the app secret of the connection matched to the payload's `page_id`/`phone_number_id`/`form_id` (`crm_meta.py:1475-1487`, `_valid_signature` at `:1124`), returning 403 `META_WEBHOOK_INVALID_SIGNATURE` on mismatch. The legacy path `communications.meta_webhook` also verifies (`communications.py:53`, `:350`). What genuinely remains:

- ☐ **Build the data-deletion callback route** (§3.3) — nothing exists today.
- ☐ **Persistent deletion store**: a `CW Meta Deletion Request` (or similar) table recording user identifier (PSID / phone / lead id), app id, deletion timestamp, and processing state, so deletions survive and are auditable. Webhook events currently live in `CW Meta Webhook Event` with payload JSON — deletions must purge or tombstone related inbox contacts (`meta_inbox`), lead events, and any stored message history for that identifier.
- ☐ **User identification by PSID/phone**: map Meta's deletion payload identifiers to internal contacts. Inbox contacts are keyed by external ids/phone — confirm the mapping covers WhatsApp (phone/PSID), Messenger (PSID), IG (IGID), and lead-ads (leadgen id has no user-level identity; document that lead-ads deletion is handled per business request, not per-user callback).
- ☐ App Secret rotation procedure if a secret is ever exposed (per-connection secrets stored encrypted via Frappe Password fields).
- ☐ Rate-limit / allowlist the callback route (it is a public POST endpoint by definition).

---

## 4. Webhook production URLs

All three URLs below derive from the Frappe site config `workshop_public_url` (fallback: request-derived `get_url()`, `crm_meta.py:118-120`, `:191-193`). **Set `workshop_public_url` in `site_config.json` to the public HTTPS ERP hostname** — otherwise behind a reverse proxy the URLs will embed the internal bench hostname and Meta's callbacks will fail.

| URL | Value | Used for |
|---|---|---|
| OAuth callback | `https://<erp-public-host>/api/method/workshop.api.crm_meta.oauth_callback` | Meta redirects here after user authorizes; code exchange happens server-side (`crm_meta.py:654`) |
| Lead/webhook ingestion | `https://<erp-public-host>/api/method/workshop.api.crm_meta.lead_webhook` | All Meta webhook events (leadgen, WhatsApp messages/statuses, page feed/comments) |
| Webhook verify token | per-connection, generated by `crm_meta.ensure_webhook_token` (`crm_meta.py:493`, 40-char hash) | Meta's one-time GET subscription handshake (`hub.verify_token` echo challenge, `_verify_lead_webhook` at `:1359`) |

Setup sequence per connection:

1. In Meta App Dashboard → Webhooks: set callback URL to the lead/webhook URL; generate/enter the verify token via the product (`ensure_webhook_token` returns both the callback URL and the token — `crm_meta.py:505`), paste into Meta's one-time verification GET. Meta echoes `hub.challenge` only if the token matches an enabled `CW Meta Connection` or the legacy singleton settings.
2. Register the OAuth redirect URI in Meta App Dashboard → Settings → Basic (exact string, including scheme/host).
3. Subscribe app fields **after** permissions are granted and tokens exist: `crm_meta.subscribe_channel` POSTs `subscribed_apps` per channel type (`crm_meta.py:~1020-1106`):
   - WABA → fields `messages`, `message_status`
   - Facebook Page → `leadgen,feed,messages,messaging_postbacks,message_reactions,follow,mention` (note: Meta uses `follow`/`mention`, not `feed_follow`)
   - Instagram → `comments,mentions,messages`, subscribed via the **linked Facebook Page token** (IG business-discovery token is insufficient — code enforces `META_INSTAGRAM_PAGE_TOKEN_REQUIRED`)
4. Default Graph API version is `v24.0` (`crm_meta.py` `_sdk_client`), overridable per connection via `graph_api_version`. Pin it deliberately; Meta deprecates versions.

Ingestion guarantees already in code: dedup by payload hash (`event_hash`, duplicates marked `Duplicate`), signature check (403 on mismatch), company resolution by page_id/form_id/phone_number_id (`_webhook_company`), and a retry sweeper (§7).

---

## 5. WhatsApp Business go-live

- ☐ **Display name approval**: the WABA display name must pass Meta review; rules — no generic names ("Business", the city name alone), no all-caps shouty names, must match the business's real-world branding, special characters/punctuation restricted, length limits enforced. A rejected name blocks **all** outbound. Change procedure: WhatsApp Manager → Phone numbers → edit display name → resubmit; expect review delay.
- ☐ **Phone number registration**: the business number must be registered on the WABA (verification via SMS/voice code — the connection notes store `codeVerificationStatus`, `crm_meta.py:857`). A number can only be on one WABA; migrating a number between WABAs deletes its history. Two-factor verification (2FA) on the WABA is mandatory for production.
- ☐ **Message templates**: business-initiated messages **outside the 24-hour customer service window require pre-approved templates**. Template review is per-template, per-language; categories (Marketing/Utility/Authentication) affect pricing and some categories face extra scrutiny. The frontend now lists approved templates per WABA (`/meta/templates`, browse-only per roadmap Phase 2.1); the submit-for-review flow is still open — until it ships, templates must be created in WhatsApp Manager or via direct Graph calls.
- ☐ **24-hour customer service window**: an inbound user message opens a 24-hour window during which free-form messages can be sent. Outside it, only approved templates. The delivery engine (`meta_delivery.py`) enforces channel/rate rules but the window semantics are Meta-side — broadcasts to non-interactive audiences must use approved templates (the broadcast dispatch already routes template vs text per channel type, roadmap Phase 1.1).
- ☐ **Per-message pricing awareness**: WhatsApp Cloud API pricing is per-message (conversation/category-based in some regions; per-message template pricing elsewhere — confirm current Meta pricing page for the target market before committing customers). Track quality rating and messaging limits per WABA (limits escalate with verified business + template quality; the connection notes already capture `quality_rating`).
- ☐ **Opt-out handling**: broadcasts filter opted-out contacts audience-side (`_audience` consent filtering, roadmap Phase 1.1). Go-live requirement: an operational STOP/unsubscribe path — inbound "STOP"/"unsubscribe" messages should set the contact's consent/opt-out flag so broadcasts exclude them. Verify the inbound webhook handler updates consent on such keywords, or add the rule to the automation engine before first broadcast.
- ☐ **Never point a business number at the Baileys bridge** (`whatsapp_connector.py`) — unofficial WhatsApp Web automation carries real BAN risk (roadmap Phase 3.3). Cloud API is the only supported production path.

---

## 6. Production deployment

### 6.1 Next.js frontend

```bash
npm run build          # must pass with zero errors (typecheck + lint run in CI discipline)
npm start              # Node server, default port 3000
```

- Run behind a reverse proxy (nginx/Caddy/Traefik) terminating HTTPS. Set `HOSTNAME`/bind appropriately; keep `next start` non-root, behind the proxy only — never expose 3000 directly.
- **Environment:** exactly one env var is legitimate — `ERP_BASE_URL` (`lib/config.ts:1`). Default is `https://cw.elfbd.com`; production must set it explicitly to the real ERP origin (roadmap 0.4 documents the drift; do not rely on the default). No `NEXT_PUBLIC_*` vars (project non-negotiable).
- The browser talks **same-origin** to `/api/...`; the Next.js API routes are the BFF to ERP (`app/api/[...path]/route.ts` + typed routes). No cross-origin browser calls, no ERP URL in client code.

### 6.2 Frappe bench production hardening

- ☐ `bench start` is dev-only. Production: gunicorn (or your supervisor of choice) + `bench schedule` + `bench worker` as separate supervised processes.
- ☐ **Redis enabled** for queue + cache + scheduler locks. The execution engine depends on Redis: broadcast dispatch lock `cw_meta_broadcast_dispatch:{name}` (30-min TTL, `meta_broadcasts.dispatch_broadcast`), automation dedup keys `cw_meta_auto_outbound:*` (600s), webhook sweeper. Without Redis, broadcasts/automations silently misbehave or lock out.
- ☐ Scheduler enabled: `bench schedule` picks up `hooks.py` `scheduler_events` — **restart scheduler/worker processes after every migrate that changes cron** (roadmap Phase 1.5 warning; the `*/5` cron entries are new).
- ☐ Site config: `workshop_public_url` set to the public ERP HTTPS host (§4); disable developer mode; `bench build` assets; no debug defaults in `site_config.json` (`allow_guests`, `developer_mode`, `disable_user_password_reset` reviewed).
- ☐ HTTPS on both apps. Same TLS termination layer preferred.

### 6.3 Cookie / CSRF considerations across domains

- Session cookie: `sid` (HttpOnly, ERP-set). If the Next.js app and Frappe ERP sit on **different registrable domains**, the `sid` cookie set by ERP will not flow to the frontend's same-origin `/api` BFF unless the BFF forwards it per-request — which it does (`forwardSetCookies()` + explicit `cookieHeader` helpers, never implicit forwarding). Keep both apps on the **same registrable domain** (e.g. `app.example.com` + `erp.example.com`) to make cookie scoping trivial; cross-registrable-domain works only because all browser auth goes through the frontend's own `/api/auth/*` routes and the BFF, but adds fragility.
- CSRF: browser mutations attach `X-Frappe-CSRF-Token` from `/api/auth/csrf`; ERP validates. Auth responses are `Cache-Control: no-store`.
- `cw_company` cookie is UI context only — never authorization (Frappe RBAC + `company_access.py` guards are the boundary). `X-CW-Company` is a hint; ERP validates shop scope regardless.
- Origin checks: mutation routes call `requireSameOrigin(request)`; origin derives from request headers — ensure the reverse proxy forwards `Host`/`X-Forwarded-*` correctly or origin checks will reject legitimate mutations.

### 6.4 Backup + monitoring basics

- ☐ DB backup: scheduled `bench backup` (or your PG dump regime) with offsite copies; test a restore before go-live.
- ☐ File backup: Frappe private files (uploaded receipts/OCR images) + Redis persistence policy (AOF recommended — Redis holds dispatch locks and dedup keys; losing them mid-broadcast risks duplicate sends).
- ☐ Log rotation on gunicorn + nginx; **no tokens/sessions/cookies in logs** (security checklist, AGENTS.md).
- ☐ Uptime monitoring on: frontend HTTPS, ERP HTTPS, the webhook callback URL (a synthetic GET should return the 403/verification behavior, proving the route is up), and a cron heartbeat (see §7).
- ☐ Alert on: scheduler process death, worker queue depth, webhook event `Failed` count, broadcast stuck in `Sending` > 30 min (stale-lock recovery exists but should page a human).

---

## 7. Post-go-live operations

### 7.1 Cron jobs the app relies on (from `workshop/hooks.py:210-216`)

Single cron entry, `*/5 * * * *`:

| Job | Purpose | Failure symptom if dead |
|---|---|---|
| `workshop.api.accounting.procurement_cases.run_overdue_escalation` | Accounting escalation (pre-existing, not Meta) | Stale escalations |
| `workshop.api.meta_broadcasts.process_scheduled_broadcasts` | Picks up broadcasts with `scheduledAt` and dispatches them | Scheduled broadcasts never fire |
| `workshop.api.meta_webhooks.retry_failed_events` | Sweeps `Failed`/`Received` webhook events under a 3-attempt budget | Failed webhook events never retry; leads/messages silently dropped |

Note: the deferred token-refresh scheduler (roadmap Phase 1.3) is **not** in cron — page/IG long-lived tokens don't expire; WABA system-user tokens are managed at connection time. If that changes, revisit.

### 7.2 Supervision

- `bench schedule` and `bench worker` as supervised services (systemd units recommended): auto-restart, alert on exit. **Restart both after any migrate** touching cron or doctypes.
- One scheduler instance per site (multiple schedulers double-fire cron jobs; Redis locks mitigate broadcasts but not all jobs).

### 7.3 Webhook retry sweeper

Already scheduled (§7.1). Operational view: Webhook Events tab in the product (`meta_webhooks.events` with status filter); manual replay via `meta_webhooks.retry` (only Received/Failed/Retrying events are replayable). Watch the Failed count as the primary ingestion-health signal.

### 7.4 First-week monitoring priorities

1. **Webhook event flow** — first events landing at `lead_webhook` (the workspace Overview shows `webhookHealth.waitingForFirstEvent`, `crm_meta.py:393`); signature failures (403s) mean app-secret mismatch.
2. **Broadcast dispatch outcomes** — `sent_count` / `last_error` on broadcast docs; stale `Sending` states.
3. **Automation replies** — outbound loop-safety is code-enforced, but keyword rules firing unexpectedly is a content problem, not a bug.
4. **Token expiry** — `token_expires_at` surfaced in DTOs; `META_REAUTH_REQUIRED` (422) responses indicate a connection needs re-OAuth.
5. **Meta app-level dashboards** — app usage/rate limits, WABA quality rating and messaging limits, template approval states.
6. **Error rates** — ERP `_server_messages` spikes, 502s from Meta (`META_SUBSCRIPTION_FAILED` paths), Next.js route errors via `app/error.tsx` boundary.

---

## 8. Embedded signup (optional, later)

For onboarding customer-owned WABAs at scale, the manual "customer joins your Business Manager / you add assets" model does not scale past a handful of customers. The future path is Meta's **Embedded Signup / Embedded SDK** flow (Facebook Login for Business embedded): each customer authorizes their own business portfolio, WABA, and phone number through an embedded dialog inside MetaHub, yielding per-customer tokens scoped to their assets — this aligns with the existing per-company connection model (`CW Meta Connection` + company scoping) and would replace manual Business Manager adds. It requires its own App Review (embedded signup business verification, `business_management`-class permissions already in scope) and should be treated as a separate Phase-4+ project, not a go-live blocker.