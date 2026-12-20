# MetaHub automation roadmap — P0/P1 contracts

Scope decision (2026-12-18): implement **P0 foundation + P1 unified inbox** first, with WhatsApp,
Messenger, Instagram DM, and Lead Ads as first-class channels. Automation builder stays
dependency-free (ordered step list, not a canvas) when it lands in P3.

## Invariants

- Browser only calls same-origin `/api/meta/*`; Next.js BFF proxies to Frappe. No new env vars,
  no JWT, no browser token/session storage, no direct browser-to-Frappe or browser-to-Meta calls.
- Frappe owns RBAC, company scope, secrets, idempotency, state transitions, and audit records.
- UI role checks and company selector are context/UX only.
- All list endpoints: `page` (1-based), `page_size` (1..100), deterministic ordering, response
  `{ data: [...], meta: { page, pageSize, total } }`.
- All mutations require login + role + `require_company_access`; reason/confirm fields where
  material; stable error codes from `workshop.api.utils.api_error`.

## P0 — foundation

### `publish_post` (contract repair)

`docs/04-meta-integration.md:78` documents a backend method that did not exist. Add to
`workshop/api/crm_meta.py`:

```
POST workshop.api.crm_meta.publish_post
  channel, channel_type, message?, caption?, link?, image_url?, video_url?,
  media_type? (AUTO|IMAGE|VIDEO|REELS|STORIES), published? (default true),
  reason (min 1), confirm (must be true)
```

Manager-only, company-scoped. Facebook Page: `/{page_id}/feed`, `/photos`, `/videos`.
Instagram: `/{ig_account_id}/media` container followed by `/media_publish`. Requires connected,
authorized channel and an audited event; returns `{ posted: true, id, url? }`. Errors:
`META_PUBLISH_INVALID`, `META_CHANNEL_NOT_CONNECTED`, `META_PUBLISH_FAILED`.

### Webhook event log

`CW Meta Webhook Event` stores verified inbound Meta callbacks before processing:
`event_hash` (sha256 of raw body, unique), `object`, `entry_id`, `event_type`, `signature_valid`,
`status` (Received/Processed/Failed/Duplicate/Retrying), `attempts`, `error_message`, `payload_json`,
`received_at`, `processed_at`.

`workshop.api.crm_meta.lead_webhook` keeps signature verification and GET challenge unchanged.
After successful verification, it records the event idempotently (Duplicate on repeated hash),
stores the parsed payload, then processes entries. Failures set status Failed with error text.

Management endpoints (System Manager / CRM Manager, company scoped):
`GET/POST workshop.api.meta_webhooks.events`, `POST workshop.api.meta_webhooks.retry`.

## P1 — unified inbox and contacts

### DocTypes (all company-scoped, `CW` prefix)

- `CW Meta Contact`: `contact_key` (unique: channel + external user id), `channel`, `company`,
  `branch`, `external_user_id`, `name`, `phone`, `email`, `locale`, `avatar_url`, `consent_status`
  (Unknown/Opted In/Opted Out), `tags` (child `CW Meta Tag Value`), `crm_lead`, `crm_customer`,
  `first_seen_at`, `last_seen_at`, `notes`.
- `CW Meta Conversation`: `conversation_key` (unique: channel + conversation id), `company`,
  `channel`, `contact`, `status` (Open/Pending/Resolved/Archived), `priority` (Low/Normal/High),
  `assigned_to` (User), `tags`, `unread_count`, `sla_due_at`, `last_message_at`, `last_message`,
  `channel_type`, `external_conversation_id`.
- `CW Meta Message`: `external_message_id` (unique), `company`, `conversation`, `channel`,
  `direction` (Inbound/Outbound/System), `message_type` (text/template/media/interactive/lead),
  `text`, `template_name`, `language_code`, `components_json`, `media_url`, `status`
  (Queued/Sent/Delivered/Read/Failed), `error_message`, `campaign`, `payload_json`, `sent_at`.
- `CW Meta Tag Value` (child): `tag`, `source`.
- `CW Meta Tag`: company, tag name/color, unique `(company, tag)`.

Existing `CW Meta Interaction` remains the raw webhook audit stream. On inbox read, a bounded
idempotent backfill materializes Contacts/Conversations/Messages from recent interactions so
existing WhatsApp/Messenger/Instagram history appears without manual data migration.

### Backend API (`workshop/api/meta_inbox.py`, registered in `workshop/api/whitelist.py`)

| Method | Auth | Notes |
|---|---|---|
| `contacts(company, page, page_size, search, tag, channel)` | activity | filtered, paginated DTOs |
| `save_contact(data=None, **kwargs)` | manager | create/update by `contact_key`; no client-controlled company |
| `set_contact_tags(contact, tags, company)` | manager | replaces tag child rows, audited |
| `conversations(company, page, page_size, status, channel, assigned_to, search)` | activity | non-managers only see own assignments; triggers bounded backfill |
| `conversation_detail(conversation, page, page_size)` | activity | conversation + paginated messages, access checked |
| `assign_conversation_v2(conversation, assigned_to, note)` | manager | ToDo + audit + realtime |
| `set_conversation_status(conversation, status, company)` | activity | explicit allowlist, audited |
| `send_inbox_message(conversation, message, template_name?, language_code?, components?)` | activity | delegates Graph send to `crm_meta.send_message`/`send_template_message`, stores `CW Meta Message`, updates conversation summary |

DTOs use camelCase (`externalUserId`, `lastMessageAt`, `assignedTo`, ...). Secrets never returned.
All material actions call `workshop.api.audit.record` and `frappe.publish_realtime`.

### Frontend BFF routes (`app/api/meta/*`)

`/api/meta/inbox/contacts` GET, `/api/meta/inbox/contacts/save` POST,
`/api/meta/inbox/contacts/tags` POST, `/api/meta/inbox/conversations` GET,
`/api/meta/inbox/conversations/detail` GET, `/api/meta/inbox/conversations/assign` POST,
`/api/meta/inbox/conversations/status` POST, `/api/meta/inbox/messages/send` POST,
`/api/meta/events` GET, `/api/meta/events/retry` POST.

Each route uses `proxyErpJson()` with `ERP_METHODS` constants, Zod validation for POST, role
guards, and `includeCompany: true` on company-scoped reads.

### Frontend UI

- `/meta/inbox` replaces the redirect with a three-pane workspace: filters/thread list, message
  thread, contact & assignment panel. Supports text send, approved WhatsApp template send,
  internal-only status changes, manager assignment, polling refresh, and Lead Ads channel filter.
- `/meta/contacts` provides searchable contact table, detail panel, tag editor, CRM lead link.
- `lib/navigation.ts` owns the new entries. All Meta pages remain under `app/(app)/meta/` with
  `requireRole(['Meta Manager','Meta Agent'])`.

## Verification

Backend (from `/home/ahr/cw`): `bench --site <site> migrate`, focused
`bench --site <site> run-tests --app workshop --module workshop.tests.test_meta_inbox_v2`,
then full suite. Frontend: `npm run typecheck`, `npm run lint`, `npm run build`.

Do not claim a layer passed when the site/dependencies are unavailable; report it explicitly.
