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
4. ✅ **RBAC hardening DONE (P-B backend, 2026-12-28)**: Meta Content + Meta Analyst Frappe roles created; central `workshop/api/meta_rbac.py` tiers (MANAGER/ACTIVITY/CONTENT/ANALYST/AGENT_ALIAS) now guard all `workshop.api.meta_*` endpoints (403 `META_*_FORBIDDEN` codes); `http.py` `ignore_permissions=True` remains; DocType perms load-bearing for the new roles. Shipped with notification center (`CW Meta Notification`), alert service (dedup/loop guards), daily digest cron (0 8 * * *), team analytics (SLA/funnel/ROI/calls).
5. ✅ **AI engine DONE (P-C backend, 2026-12-28, commit 6ab8822)**: pluggable per-company providers (claude/openai/openrouter/custom OpenAI-compatible), write-only Password api_key, `meta_ai.get_settings/save_settings/test_settings`, escalation keyword + manual takeover pin → AI silent + handoff recorded, `CW Meta AI Usage` daily meter feeding P-F billing. AI outbound messages carry `ai=1` end to end.
6. ✅ **Ads/catalog/push DONE (P-G backend, 2026-12-28, commit 6ab8822)**: `meta_ads.*` (hybrid local persist + real Graph sync with verbatim `sync_error`), `meta_catalog.*` (same sync model), `meta_push.*` (VAPID P-256 keygen in Frappe, aes128gcm web-push encryption, 404/410 subscription cleanup).
7. ✅ **Call notes + billing DONE (P-D+P-F backend, 2026-12-28, commit 71bccab)**: `CW Meta Call Note` + `meta_calls.save_call_note/list_call_notes` (company-scoped, links normalized http-only), recording_url DTO omission, missed/failed-call notification + deduped WhatsApp manager alerts; `CW Meta Billing Settings` (write-only Stripe keys) + `meta_billing.get_status/create_checkout/open_portal` (usage metering joins `CW Meta AI Usage`) + hmac-verified Stripe webhook.
8. ✅ **Embedded signup + compliance DONE (P-E+P-H backend, 2026-12-28, commits e838d02 / 0f929ab)**: `meta_onboarding.get_embedded_config/embedded_exchange` (code→token server-side, WABA resolution); `CW Meta Deletion Request` + guest rate-limited `meta_deletion.request_user` + `process_signed_request` (hmac); erasure pipeline across 8 doctypes; 24-month retention cron; deletion-callback log redaction + public proxy route. App Review submission package: `docs/15`, embedded signup setup: `docs/16`. Full workshop suite: 390 tests, 0 failures, 1 pre-existing skip. **All code phases P-A→P-H complete; remaining work is operational (Phase 4 below).**
5. Dead code from Phase 0.7, plus `index/` legacy Vite dashboard (superseded by metahub) — archive or delete.

## Phase 4 — Meta app review and go-live (operational)

1. **Business verification** on the Meta Business portfolio (legal business name, address, phone, domain verification).
2. **App review for Advanced Access** on the permissions the product uses: `whatsapp_business_messaging`, `whatsapp_business_management`, `pages_messaging`, `instagram_manage_messages`/`instagram_content_publish`, `pages_manage_posts`, `ads_management`/`ads_read`, `business_management`, lead-gen reading. Each needs a screencast + written justification.
3. **Privacy policy + data deletion**: ✅ complete — frontend public `/privacy-policy` + `/data-deletion` pages (metahub 3deaaff, proxy allowlist); backend `meta_deletion.request_user` + `CW Meta Deletion Request` + rate limiting, hmac-signed deletion callback (`workshop.api.meta_deletion`), identifier log redaction, 24-month retention cron (backend 0f929ab/9b42eda).
4. **Webhook production URLs**: OAuth callback `.../api/method/workshop.api.crm_meta.oauth_callback`, lead/webhook `.../lead_webhook`, verify tokens per connection; subscribe app fields after permissions are granted.
5. **WhatsApp Business go-live**: display name approval, phone number registration, message template review (WhatsApp requires template approval for business-initiated messages outside the 24-hour window), 24-hour customer service window rules, per-message pricing awareness.
6. **Production deployment**: ✅ prep complete — ERP backend already live in beta at `https://continental-motor.com` (`workshop_public_url` set, `cookiedomain` unset). Frontend deploys to **Vercel**; runbook `docs/17-vercel-deployment.md` (only env var: `ERP_BASE_URL`; custom domain under the same registrable domain recommended). REMAINING: owner creates the Vercel project + custom domain, then Meta console URL updates (docs/17 §4).
7. **Embedded signup**: ✅ code complete both sides — frontend `FB.login` config_id flow + exchange BFF routes (metahub 119c0da); backend `meta_onboarding.get_embedded_config/embedded_exchange` (code→token server-side, WABA resolution). REMAINING (operational): owner creates the embedded-signup flow in the Meta console and pastes the config ID into `CW Meta Integration Settings` (docs/16 §2).
8. **Go-Live Control** (new, 2026-12-29): ✅ admin page `/meta/golive` (Meta Manager) — readiness checklist (9 checks), live app-credential verification (`debug_token`), one-click app webhook field subscription, live WhatsApp number/template inspection, write-only System User token storage. Backend `workshop.api.meta_golive` + 22 tests; frontend metahub b22d784.

## Verification standards (per change)

- Frontend: `npm run typecheck && npm run lint && npm run build`.
- Backend: `bench --site cw.dotech.biz migrate`, focused `run-tests --app workshop --module ...`, then full workshop suite.
- Security checklist in `AGENTS.md` before finishing any change.