# MetaHub checkpoint — UI-ready handoff

Date: 2026-12-20
Scope: MetaHub frontend (`/home/ahr/metahub`) + Workshop backend (`/home/ahr/cw/apps/workshop`)

## Status

The project is in a UI-collaborative state. Core Meta connect/load, inbox, webhook visibility, publishing, and rule/broadcast draft contracts are implemented with same-origin BFF routes, typed client methods, and backend tests.

## Implemented (major)

### Auth and shell
- Existing Frappe cookie + CSRF session flow preserved.
- Protected Meta area under `/meta` with role guard (`Meta Manager`, `Meta Agent`).
- Navigation includes MetaHub, Inbox, Contacts, Automations, Broadcasts, Webhooks.

### Connect and load (P0)
- `POST /api/meta/connect/start` -> `workshop.api.crm_meta.connect_start`.
- OAuth callback redirects to `/meta?connected=1&company=...&connection=...&notice=...` when `return_to` matches `X-CW-App-Origin`.
- `GET /api/meta/load-all` returns status, connections (with channel counts), channels, inbox preview, webhook health, and optional backfill result.
- Meta workspace Overview handles callback, loads all assets/conversations/leads, supports multiple connections per company, and reconnect/import/sync actions.

### Unified inbox (P1 backend + usable UI)
- Backend DocTypes: `CW Meta Contact`, `CW Meta Conversation`, `CW Meta Message`, `CW Meta Tag`, `CW Meta Tag Value`, `CW Meta Webhook Event`.
- Backend APIs: `workshop.api.meta_inbox.*` (contacts, save_contact, set_contact_tags, conversations, conversation_detail, assign_conversation, set_conversation_status, send_inbox_message).
- BFF routes under `/api/meta/inbox/*`.
- Real inbox page at `/meta/inbox` with conversation list/detail, status changes, and reply.
- Contacts page at `/meta/contacts` with list/search/save.

### Webhooks / ops
- `lead_webhook` logs raw signed events into `CW Meta Webhook Event` (idempotent hash) and marks processed/failed.
- `workshop.api.meta_webhooks.events` + `retry` implemented.
- BFF routes `/api/meta/events`, `/api/meta/events/retry`.
- Webhooks page at `/meta/webhooks` with retry action.

### Messaging / publishing / ads / catalog
- Existing BFFs preserved for leads, threads, interactions, messages, templates, comments, history sync, assets, insights, ads update, catalog save.
- Implemented missing backend `workshop.api.crm_meta.publish_post` (Facebook feed / Instagram media container + publish).

### Automations and broadcasts (MVP contract)
- Backend DocTypes: `CW Meta Automation Rule`, `CW Meta Broadcast`.
- Backend APIs: `workshop.api.meta_automation.list_rules/save_rule`, `workshop.api.meta_broadcasts.list_broadcasts/save_broadcast`.
- BFF routes: `/api/meta/automations`, `/api/meta/automations/save`, `/api/meta/broadcasts`, `/api/meta/broadcasts/save`.
- UI pages: `/meta/automations`, `/meta/broadcasts` (draft/rule CRUD ready; execution/dispatch is next).
- Frontend types/client/BFF are now wired (no 501 stubs). Backend tests cover save/list and queue confirmation guard.

## Contracts for frontend developers

Read in order:
1. `docs/06-meta-connect-and-load.md`
2. `docs/07-meta-backend-architecture.md`
3. `docs/08-meta-api-catalog.md`
4. `docs/09-meta-frontend-development-guide.md`

Rules:
- Browser calls only `/api/meta/*`.
- Use `metaApi` from `lib/meta/client.ts` and DTOs from `lib/types.ts`.
- Handle errors with `getApiErrorCode/getApiErrorMessage` from `lib/api/client.ts`.

## Verification run

Frontend (`/home/ahr/metahub`):
- `npm run typecheck` pass
- `npm run lint` pass
- `npm run build` pass

Backend (`/home/ahr/cw`, site `cw.dotech.biz`):
- `python3 -m py_compile` on changed API modules pass
- `bench --site cw.dotech.biz migrate` pass
- `bench --site cw.dotech.biz run-tests --app workshop --module workshop.tests.test_meta_connect_inbox_api` pass (6 tests)

## Remaining next steps (post-checkpoint)

- Add real automation execution engine (trigger matching on inbound events, idempotent action log).
- Add broadcast audience resolution + safe queued dispatch worker (WhatsApp templates only where required), delivery metrics.
- Add richer inbox features: contact merge, tag editor, assignment picker, realtime subscriptions, attachments/media rendering.
- Add backend/UI for webhook subscription health per asset and sync diagnostics.
- Add end-to-end tests with real Meta sandbox credentials and role-scoped UI tests.
- Remove temporary `yarn.lock` change from unrelated package-manager churn if not intended.
