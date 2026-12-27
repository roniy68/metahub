# MetaHub product plan — full marketing-team SaaS

Date: 2026-12-28. Decisions locked with the product owner in an interactive planning session.
Companion docs: `docs/11-gap-analysis-and-roadmap.md` (build status), `docs/12-golive-operations.md` (Meta app review runbook), `docs/13-privacy-policy-draft.md`.

## Vision

A ManyChat-class product for the whole marketing team: every Meta operation (WhatsApp, Messenger, Instagram, lead ads, catalog, ads, publishing) from one dashboard, multi-tenant SaaS shape, WhatsApp-first, AI-assisted, live through Meta app review.

## Locked decisions

| Area | Decision |
|---|---|
| Tenancy | Single Frappe site; company = tenant via existing company scoping (`company_access.py`). Agency mode = company switcher for Managers. |
| Roles | Meta Manager (full), Meta Agent (inbox/leads/contacts/calls), **Meta Content** (ads/catalog/publishing only, no conversations), **Meta Analyst** (read-only dashboards/reports). New Frappe roles + `requireRole` guards + nav filtering. |
| Onboarding | **Both in parallel**: concierge OAuth now (you add client companies in Frappe) + Meta embedded signup as the SaaS front door (lands with app review). |
| AI | Pluggable provider abstraction, per-company config. Adapters: Anthropic Claude, OpenAI, OpenRouter, self-hosted OpenAI-compatible base URLs (Ollama/vLLM). Keys stored encrypted in Frappe (Password fields), never in browser. |
| AI handoff | Keyword escalation (configurable trigger words per company) + manual takeover pin (any Agent can pin a conversation; AI stays silent until unpinned). No business-hours gate (optional later). |
| Calling | Inbound call log, outbound click-to-call, call notes + contact/conversation links, recordings **pending verification** of Meta Calling API availability for the app's setup — fallback: log + notes + provider-side recording links when exposed. |
| Alerts | Email (Frappe), WhatsApp alerts to managers (via the business number, with loop guards), daily digest per company, web push (VAPID keys in Frappe + service worker) + in-app notification center. |
| Dashboard | Four panels per company: response/SLA health, lead conversion funnel, broadcast/automation ROI, calls + ad spend. |
| Billing | Stripe now: per-company subscriptions, webhook-driven status, usage tracking (messages sent, AI tokens, calls) stored in Frappe for pricing/quota views. Stripe keys in Frappe site config — no new Next.js env vars. |
| Compliance | GDPR + PDPA framing; retention: conversations 24 months, leads 24 months, erasure on verified request; data-deletion callback route (stub exists → production hardening: signature verification, persistent store, PSID/phone→contact mapping). |
| Ads/catalog | Full parity: insights, managed controls (pause/resume/budget), full campaign creation (campaigns/ad sets/ads/audiences), catalog management (products/stock/prices, commerce orders where enabled). |

## Can one Meta app serve SaaS? (guidance)

Yes — this is the standard SaaS-provider shape, with caveats:

1. **Your live verified app can authorize client assets.** Clients connect their own Business Manager / WABA / ad accounts via embedded signup or manual add; tokens are stored per company (the `CW Meta Connection` cloning already supports this).
2. **Embedded signup for WhatsApp** requires the app to hold `whatsapp_business_management` + `whatsapp_business_messaging` with Advanced Access, and Meta may require tech-provider-style review once you onboard many businesses at scale. Start embedded-signup + concierge; expect Meta to ask for more review as you scale — the runbook (`docs/12`) sequences this.
3. **Per-client costs stay with the client.** WhatsApp per-message pricing bills the client's WABA; your Stripe billing covers the SaaS layer. Keep usage tracking per company so you can price fairly.
4. **Keep permissions current.** Every new feature that touches a new permission (e.g., catalog management, ads management for other businesses) may need an App Review re-submission. Batch permission additions into review rounds.
5. **Risk concentration:** one app = one review fate. Mitigation: the app is verified/live already; keep screencasts and justification docs (`docs/12`) updated per review round.

## Build phases (order of attack)

- **P-A (in flight now):** Phase 3 backend consolidation + RBAC audit, Phase 2 surfaces (leads board, automation steps, canned replies, inbox media/live, templates submit), calls foundation (call log doctype, webhook ingestion, list/initiate APIs, calls page, click-to-call), Phase 4 docs.
- **P-B — team foundation:** new Frappe roles (Meta Content, Meta Analyst) + guards + nav; company switcher polish (agency mode); in-app notification center; email alerts (new lead, unassigned conversation, missed call, broadcast failure); daily digest job.
- **P-C — AI engine:** provider abstraction + adapters (Claude, OpenAI, OpenRouter, custom base URL); per-company AI settings doctype (provider, model, key, system prompt/tone, escalation keywords); AI reply execution inside the automation engine with handoff rules (keyword escalation, takeover pin); AI message audit + token usage tracking.
- **P-D — calling completion + WhatsApp alerts:** recordings verification/fallback, call notes UI, manager WhatsApp alerts with loop guards (never alert a business number about its own outbound alerts).
- **P-E — onboarding + app review:** embedded signup flow (Next.js public routes + Frappe provisioning), concierge onboarding doc, App Review submission package (screencasts per permission from `docs/12`), business verification steps.
- **P-F — billing:** Stripe per-company subscriptions (keys in Frappe), webhook route (public, signature-verified), usage tracking rollups, quota display; overage policy page.
- **P-G — parity + dashboards:** managed ad controls, full campaign creation, catalog management; four-panel company dashboard grid; web push (service worker + VAPID in Frappe).
- **P-H — compliance + go-live:** deletion callback production hardening, retention jobs (24-month conversation/lead purge), erasure pipeline (PSID/phone→contact), SaaS security audit (rate limits per company+user, token-at-rest check, origin checks), production deployment per `docs/12`.

## Standing constraints (unchanged)

AGENTS.md non-negotiables stay in force: no new Next.js env vars (secrets live in Frappe), no JWT/browser token storage, browser only same-origin `/api/...`, Frappe RBAC + company scoping is the final boundary, mutations CSRF+origin checked, typecheck/lint/build clean per change.