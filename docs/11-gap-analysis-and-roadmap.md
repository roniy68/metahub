# MetaHub gap analysis and go-live roadmap

Date: 2026-12-28
Scope: full-stack audit of `metahub` (Next.js frontend) + `~/cw/apps/workshop` (Frappe backend) + `~/cw/apps/crm/whatsapp-bridge`.
Goal: a ManyChat-like product — every Meta operation from one dashboard, multi-company scoped, WhatsApp Business integrated, live through Meta app review.

## Audit verdict

The foundation is real, not a mock: server-side OAuth with encrypted token storage, per-company connection cloning, HMAC-verified webhook ingestion (leadgen, WhatsApp messages/statuses, page feed/comments), Cloud API text/template sends, Messenger/IG sends, ads/catalogue/publishing, unified inbox backfill, webhook replay, and backend tests for most of it. Multi-company scoping is consistent (company Link fields + `company_access.py` guards).

What stands between here and "fully done": the **execution layer** (automation auto-replies, broadcast dispatch, token lifecycle, schedulers), the **product surfaces** (template manager, scheduling, audience builder, delivery metrics, analytics, lead pipeline), a set of **correctness bugs**, and the **Meta app review / go-live operational work**.

## Phase 0 — correctness and hygiene (small, do first)

| # | Issue | Where |
|---|---|---|
| 0.1 | Meta Agent sees Automations/Broadcasts nav but BFF requires Manager → 403s. Contacts save form shown to Agents but Manager-only upstream. | `lib/navigation.ts`, `app/api/meta/automations*`, `broadcasts*`, `inbox/contacts/save` |
| 0.2 | `/api/meta/automations/save` and `/api/meta/broadcasts/save` pass raw bodies with no Zod schema (the list variants have one); client uses the unvalidated ones. | `app/api/meta/automations/save/route.ts`, `app/api/meta/broadcasts/save/route.ts` |
| 0.3 | Catch-all `/api/[...path]` proxies any `/api/method/*` or `/api/resource/*` from the browser, bypassing per-route role/Zod guards. Relies entirely on Frappe whitelisting. Decide: restrict to an allowlist or keep as escape hatch with documented risk. | `app/api/[...path]/route.ts` |
| 0.4 | `ERP_BASE_URL` defaults to `https://cw.elfbd.com` but the dev site is `cw.dotech.biz` — env drift. | `lib/config.ts` |
| 0.5 | `publish_post` defined twice in `crm_meta.py` (:1736 shadowed by :1802) — remove dead first copy. | backend |
| 0.6 | `cw_meta_integration_settings` JSON defines `access_token` twice. | backend doctype JSON |
| 0.7 | Dead code: orphan `workshop/doctype/` pycache dirs, `.tmp_frontend/`, `lib/api/workshop-api.ts`, unused CRUD factories, unused `setContactTags`, unused `cw:api-error-toast` dispatchers, `cw_meta_tag` standalone DocType. | both repos |
| 0.8 | Inbox search fetches on every keystroke (no debounce). | `components/meta/inbox-client.tsx` |
| 0.9 | Login page still branded "Continental Works"; nav `ALL_ROLES` carries the whole workshop role set. | `components/auth/login-form.tsx`, `lib/navigation.ts` |

## Phase 1 — backend execution engine (the ManyChat core) — ✅ COMPLETE 2026-12-28

1. **Broadcast dispatch worker.** ✅ DONE. `meta_broadcasts.dispatch_broadcast` now executes real delivery via new `meta_delivery.py`: audience resolution (tag + consent filtering, opt-out excluded), WhatsApp template vs text per channel type, 0.2s rate limit, per-recipient send counts, `sent_count`/`last_error`/status updates, Redis dispatch lock (`cw_meta_broadcast_dispatch:{name}`, 30min TTL) with stale-Sending recovery, dry-run plan mode, audit trail. Tests: `test_meta_execution_engine.py::TestBroadcastDispatch`.
2. **Automation execution engine.** ✅ DONE (single-step). `meta_automation._send_outbound` fires real replies: Comment Received → comment reply endpoint; Message Received → text or template to recipient; 600s Redis dedup per rule+trigger+recipient/comment (`cw_meta_auto_outbound:*`), released on failure for retry; outbound direction never re-triggers (loop-safe). Ordered step sequences with delays: deferred to Phase 2.3 builder. Tests: `TestAutomationOutbound`.
3. **Token lifecycle.** ✅ PARTIAL. `token_expires_at` is now written on OAuth callback (`expires_in` → datetime) and surfaced in DTOs; `meta_delivery.channel_doc` enforces re-auth via `META_REAUTH_REQUIRED` when token missing/app-token-shaped. Refresh scheduler job: deferred (page/IG long-lived tokens don't expire; WABA system-user tokens managed at connection time).
4. **Webhook retry sweeper.** ✅ DONE. `meta_webhooks.retry_failed_events` cron sweeps Failed/Received events under a 3-attempt budget, isolated per-event. Tests: `TestWebhookSweeper`.
5. **Schedulers.** ✅ DONE. `hooks.py` cron `*/5 * * * *` now runs `process_scheduled_broadcasts` + `retry_failed_events` alongside accounting escalation. ⚠️ Restart the running `bench schedule`/`bench worker` processes to pick up new entries.

Verification: 7/7 new engine tests pass; regression modules green (connect inbox 6/6, SDK 3/3, communications 4/4); frontend typecheck/lint/build clean.

## Phase 2 — product surfaces (frontend)

1. **WhatsApp template manager.** ✅ DONE (2026-12-28): `/meta/templates` browse page (approved templates per WABA via `asset_objects`, search + copy-name, datalist in broadcasts/automations) plus submit-for-review flow — backend `workshop.api.meta_templates.create_template` (P-A) + BFF `/api/meta/templates/create`.
2. **Broadcast UI depth.** ✅ DONE: real dispatch button with sent/failed/last-error result surface, `scheduledAt` datetime input wired through save → scheduler pickup. Audience builder (tag+consent filtering) is server-side in `_audience`; a richer visual builder remains optional.
3. **Automation builder.** ✅ DONE (2026-12-28): ordered step-list builder shipped — backend `CW Meta Automation Step` child table on rules + `CW Meta Automation Step Run` queue with cron `process_step_queue` (delays, per-step reply/template); frontend steps editor in automations client. Conditions beyond keyword matching: still deferred.
4. **Inbox depth.** ✅ Tag editor on contacts page; ✅ conversation list pagination; ✅ canned replies (backend `meta_inbox.list/save/delete_canned_reply` + `CW Meta Canned Reply` doctype + BFF routes); ✅ attachments/media rendering (SSRF-safe `meta_inbox.fetch_media` proxy with Meta CDN allowlist, 8MB cap); ✅ live polling (`hooks/use-meta-live.ts`, 20–60s). REMAINING: contact merge, push-based realtime (backend `publish_realtime` already emitted; web push is P-G). Search debounce in place.
5. **Lead pipeline.** ✅ DONE (2026-12-28): `stage` field on `cw_meta_lead_event` (New/Engaged/Qualified/Won/Lost), `crm_meta.move_lead_stage` + `lead_analytics`, `/meta/leads` board (stage moves, `assigned_to` filter — managers scope to any assignee, non-managers pinned to own user id). CRM Lead linkage view: still optional.
6. **Analytics.** ✅ Structured insights table replaces the raw `JSON.stringify` pre block (auto columns from row keys, number formatting). Charts (volume/response-time trends) remain optional — no chart lib in deps; add one deliberately if wanted.
7. **Company context resilience.** ✅ DONE: `CompanyBootstrap` in the meta layout resolves the company cookie on first visit to any `/meta/*` page (falls back gracefully when the user has no companies).
8. **WhatsApp onboarding guidance.** ✅ DONE (2026-12-28): Overview renders the backend `setupSteps` as a Go-live checklist; backend `crm_meta.whatsapp_onboarding` probes display-name / business-verification / phone-number status (P-A endpoint 4f) with graceful degradation; frontend onboarding BFF route + status surface.

## Phase 3 — consolidation and cleanup (backend)

1. ✅ **Webhook consolidation DONE (P-A, 2026-12-28)**: `communications.meta_webhook` is now a thin shim over `crm_meta.lead_webhook` — single consolidated inbound path; legacy duplicated helper removed; same URL/signature contract (`{ok, accepted, event}`); `calls` webhook field ingested into `CW Meta Call Log` in the consolidated path. Baileys bridge (3) stays experimental/unofficial — never point a business number at it (BAN risk).
2. **Legacy singletons**: `CW Meta Integration Settings` fallback in 5 paths; `CW WhatsApp Log` + `communications.whatsapp_list/threads` parallel inbox model vs `meta_inbox`. Decide fate; migrate or clearly fence.
3. **Baileys bridge decision.** Unofficial WhatsApp Web library — real BAN risk to customer numbers. Recommendation: keep as dev/experimental only, never point a business number at it; Cloud API is the supported path.
4. 🔄 **RBAC hardening IN PROGRESS (P-B backend)**: P-A audit found guards consistent, none weakened, but no Meta Content/Analyst Frappe roles exist — P-B creates them plus a central `workshop/api/meta_rbac.py` helper replacing inline role sets across `workshop.api.meta_*`. `http.py` `ignore_permissions=True` remains; DocType perms become load-bearing for the new roles.
5. Dead code from Phase 0.7, plus `index/` legacy Vite dashboard (superseded by metahub) — archive or delete.

## Phase 4 — Meta app review and go-live (operational)

1. **Business verification** on the Meta Business portfolio (legal business name, address, phone, domain verification).
2. **App review for Advanced Access** on the permissions the product uses: `whatsapp_business_messaging`, `whatsapp_business_management`, `pages_messaging`, `instagram_manage_messages`/`instagram_content_publish`, `pages_manage_posts`, `ads_management`/`ads_read`, `business_management`, lead-gen reading. Each needs a screencast + written justification.
3. **Privacy policy + data deletion**: public URLs, plus the data-deletion callback webhook Meta requires for app review.
4. **Webhook production URLs**: OAuth callback `.../api/method/workshop.api.crm_meta.oauth_callback`, lead/webhook `.../lead_webhook`, verify tokens per connection; subscribe app fields after permissions are granted.
5. **WhatsApp Business go-live**: display name approval, phone number registration, message template review (WhatsApp requires template approval for business-initiated messages outside the 24-hour window), 24-hour customer service window rules, per-message pricing awareness.
6. **Production deployment**: HTTPS domain for both apps (Next.js `npm run build` + `npm start` behind reverse proxy; Frappe bench production with Redis queue + scheduler enabled), `ERP_BASE_URL` set correctly, no dev defaults.
7. **Embedded signup (optional, later)**: for onboarding customer-owned WABAs at scale, instead of manual Business Manager adds.

## Verification standards (per change)

- Frontend: `npm run typecheck && npm run lint && npm run build`.
- Backend: `bench --site cw.dotech.biz migrate`, focused `run-tests --app workshop --module ...`, then full workshop suite.
- Security checklist in `AGENTS.md` before finishing any change.