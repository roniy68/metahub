# MetaHub Meta integration — backend architecture

This document describes the Frappe side of MetaHub. It is the source of truth for backend developers and for frontend developers who need to know which promises the BFF can make. API-by-API contracts live in `docs/08-meta-api-catalog.md`; the connect-and-load UI flow lives in `docs/06-meta-connect-and-load.md`.

## 1. Layering

```text
Browser (Next.js)
  -> same-origin /api/meta/* BFF route
    -> lib/api/erp-proxy.ts
      -> Frappe /api/method/workshop.api.<module>.<function>
        -> workshop/api/*.py (guards, validation, audit)
          -> workshop/services/meta_business_sdk.py
            -> Meta Graph API
```

Rules:

- Browser code never calls Frappe or Meta directly.
- Browser sends `sid`, CSRF, `X-CW-Company`, and `X-CW-App-Origin` only to the Next.js app.
- The BFF forwards `sid`, CSRF, company context, and app origin upstream; it never stores tokens.
- Frappe remains the authorization boundary. UI role guards are convenience only.
- All Meta credentials, tokens, app secrets, and webhook secrets stay server-side in Frappe `Password` fields.

## 2. Module map

| Module | Responsibility |
|---|---|
| `workshop/api/crm_meta.py` | OAuth, shared app profile, connections, asset discovery/import/sync/subscribe, leads, interactions, ads, catalogue, publishing, messaging, history backfill, `load_all`, webhook ingest. |
| `workshop/api/meta_inbox.py` | Unified Contacts / Conversations / Messages API and bounded backfill from raw interactions. |
| `workshop/api/meta_webhooks.py` | Webhook event inspection and bounded replay. |
| `workshop/api/communications.py` | Legacy WhatsApp settings, manual WhatsApp logging, compatibility webhook, LiveKit call room. |
| `workshop/api/whitelist.py` | Registers every public function in the API modules above. Private helpers (leading `_`) are never exposed. |
| `workshop/api/company_access.py` | `require_company_access`, `allowed_company_ids`; resolves shop scope from active user profile, employee, and User Permission rows. |
| `workshop/api/audit.py` | Central audit writer used for Meta changes. |
| `workshop/api/utils.py` | `api_error`, `get_payload`, `clean_str`, `pagination`, `paginated`, phone/email helpers. |
| `workshop/services/meta_business_sdk.py` | Thin Graph API client built on the official Facebook Python SDK. Raises `MetaSDKError` without echoing secrets. |

## 3. Data model

### 3.1 Connection and configuration

| DocType | Role | Key fields |
|---|---|---|
| `CW Meta App Profile` | Shared, company-independent Login for Business app metadata. | `profile_name`, `app_id`, `app_secret`, `login_configuration_id`, `graph_api_version`, `enabled`. |
| `CW Meta Connection` | One company-owned OAuth account. Many allowed per company. | `connection_name`, `company`, `app_id`, `app_secret`, `login_configuration_id`, `access_token`, `status`, `webhook_verify_token`, `graph_api_version`. |
| `CW Meta Integration Settings` | Legacy singleton fallback for one-company WhatsApp setups. | `company`, `app_id`, `access_token`, `webhook_verify_token`, `phone_number_id`. New flows should prefer `CW Meta Connection`. |
| `CW Meta Channel` | A discovered/imported asset: Page, Instagram profile, WhatsApp WABA/phone, Lead Form, Ad Account, Catalogue, Pixel, Dataset. | `channel_name`, `company`, `connection`, `channel_type`, `external_id`, `page_id`, `instagram_account_id`, `whatsapp_business_account_id`, `phone_number_id`, `access_token`, `default_assignee`. |

### 3.2 Unified inbox

| DocType | Role | Key fields |
|---|---|---|
| `CW Meta Contact` | Person identity per channel. | `contact_key` (`channel:externalUserId`), `external_user_id`, `display_name`, `phone`, `email`, `tags`, `crm_lead`, `crm_customer`. |
| `CW Meta Conversation` | Thread per channel and external conversation ID. | `conversation_key`, `contact`, `external_conversation_id`, `status`, `priority`, `assigned_to`, `tags`, `last_message_at`. |
| `CW Meta Message` | One inbound/outbound message in a conversation. | `external_message_id`, `conversation`, `direction`, `message_type`, `text`, `template_name`, `components_json`, `status`, `sent_at`. |
| `CW Meta Tag Value` | Child row used by Contact and Conversation tag tables. | `tag`, `source`. |
| `CW Meta Tag` | Optional company tag definition/color. | `tag_name`, `company`, `color`, `enabled`. |

### 3.3 Events and audit stream

| DocType | Role | Key fields |
|---|---|---|
| `CW Meta Interaction` | Raw, idempotent event stream from webhooks and history sync. Source for CRM Lead creation and inbox backfill. | `external_event_id` (name), `channel`, `event_type`, `conversation_id`, `direction`, `external_user_id`, `message_text`, `crm_lead`, `received_at`. |
| `CW Meta Lead Event` | Imported Lead Ads event with CRM Lead result. | `meta_lead_id` (name), `channel`, `form_id`, `campaign_id`, `status`, `crm_lead`, `received_at`. |
| `CW Meta Webhook Event` | Immutable-style raw webhook log with replay status. | `event_hash` (unique), `company`, `entry_id`, `event_type`, `status`, `attempts`, `accepted`, `payload_json`, `processed_at`. |

Relationships are logical `Link` fields, not Frappe parent/child ownership except `CW Meta Tag Value`. Deleting a channel does not cascade automatically; cleanup code deletes dependent records explicitly.

## 4. Identity, roles, and company scope

Helpers in `crm_meta.py`:

- `_require_manager()` — login plus one of `Administrator`, `System Manager`, `CRM Manager`, `Sales Manager`, `Marketing Manager`; elevated flags (`isAdministrator`, `isWorkshopAdmin`) bypass.
- `_require_activity()` — login plus CRM/marketing/service roles; returns a boolean indicating manager-level access. Non-managers are filtered to records assigned to `frappe.session.user`.
- `require_company_access(company)` — fails with `COMPANY_REQUIRED` / `COMPANY_ACCESS_DENIED`.
- `allowed_company_ids()` — Administrator gets all; others get active shops from `CW User Profile`, active `Employee` companies, and `User Permission` rows.

Every read either requires an explicit allowed company or returns only the caller's allowed set. Every mutation derives company from the stored record and re-checks access.

Frontend equivalents: `Meta Manager` and `Meta Agent` are UI labels; the ERP role checks above are final.

## 5. OAuth connect flow

`connect_start` is the supported path for “add another Facebook account”:

1. BFF `/api/meta/connect/start` validates the JSON body and forwards `company`, `X-CW-Company`, and `X-CW-App-Origin`.
2. ERP `_valid_return_to()` requires the browser-provided `return_to` origin to equal `X-CW-App-Origin`. No app URL env var is used.
3. If no `connection` is supplied, ERP clones the shared `CW Meta App Profile` into a new company `CW Meta Connection` with status `Pending`, a generated webhook verify token, and the shared Login Configuration ID.
4. ERP stores `{user, company, connection, return_to}` in `cw_meta_oauth:<state>` for 600 seconds.
5. Browser redirects to Meta's Login for Business dialog with `client_id`, `config_id`, `redirect_uri`, and `state`. Legacy `scope` lists are intentionally not sent.
6. `oauth_callback` (guest, signed by state) exchanges the code server-side, saves the token, discovers assets, imports them, subscribes channels, then redirects back to `{return_to}/meta?connected=1&...` when a valid `return_to` exists.
7. Frontend calls `/api/meta/load-all?backfill=1`, then refreshes `/api/meta/status`, threads, and leads.

Failures before a valid state return safe HTML via `_oauth_result`; failures after context resolution redirect back with `connected=0` and a sanitized notice.

## 6. Webhook flow

`lead_webhook` is guest-accessible and verifies `X-Hub-Signature-256` against App Secrets from enabled connections (plus the legacy singleton). It handles both Lead Ads and interaction fields.

```text
Meta webhook
  -> HMAC verification
  -> JSON parse
  -> _log_webhook_event(payload)        # idempotent by SHA-256 payload hash
  -> _process_webhook_payload(payload)  # leads + interactions
  -> mark CW Meta Webhook Event Processed / Failed
```

Important behaviors:

- Duplicate payloads are marked `Duplicate` and not reprocessed.
- WhatsApp status/account/template/security changes are stored as `System` interactions; they do not create leads.
- Inbound messages and comments create/link CRM Leads through `_create_interaction_lead`.
- `CW Meta Webhook Event.company` is derived from the matching enabled channel; replay is company-scoped and limited to 3 attempts.
- The legacy `communications.meta_webhook` remains for older WhatsApp singletons and writes to `CW WhatsApp Log` plus compatibility interactions.

## 7. Unified inbox materialization

`meta_inbox._backfill(company, limit=200)` turns the raw interaction stream into Contacts, Conversations, and Messages:

- Key format: `contact_key = <channel>:<externalUserId>`, `conversation_key = <channel>:<externalConversationId>`.
- Only `Message` and `Comment` interaction types are materialized.
- Messages are deduplicated by `external_message_id`, which equals the interaction's `external_event_id`.
- Conversation `last_message_at` / `last_message` advance monotonically; explicit status and assignment are not overwritten on later backfills.
- Backfill is bounded, idempotent, and safe to call from list endpoints with an explicit company.
- In a later phase this should be replaced or supplemented by Frappe background jobs for higher volume.

## 8. Meta Graph access

`MetaBusinessClient.request(method, path, params)`:

- Accepts a string path or a tuple `(id, edge)`.
- Uses the configured Graph API version (default `v24.0`).
- Raises `MetaSDKError` on Facebook API errors; messages are surfaced through `api_error` without tokens.
- Every upstream failure has a specific error code such as `META_OBJECT_UPDATE_FAILED`, `META_POST_PUBLISH_FAILED`, or `META_HISTORY_FAILED`.

Mutating Graph operations require `reason` and `confirm=true` for ads, catalog, and publishing. They write an audit record and publish a realtime event.

## 9. Error contract

`api_error(code, message, status, fields)` produces:

```json
{
  "error": {
    "code": "META_POST_PUBLISH_FAILED",
    "message": "Meta rejected this post.",
    "fields": {}
  }
}
```

Frontend should branch on `error.code`, display `error.message`, and map `error.fields` to form errors. See `docs/08-meta-api-catalog.md` for the complete code list.

## 10. Local setup and verification

```bash
cd /home/ahr/cw
bench --site cw.dotech.biz migrate
bench --site cw.dotech.biz run-tests --app workshop
bench --site cw.dotech.biz run-tests --app workshop --module workshop.tests.test_meta_business_sdk
bench --site cw.dotech.biz run-tests --app workshop --module workshop.tests.test_meta_connect_inbox_api
```

`workshop.tests.test_meta_connect_inbox_api` covers:

- `connect_start` cloning and return URL validation.
- `load_all` merge and backfill shape.
- Inbox backfill, detail, status, assignment, and send.
- Webhook logging and replay.
- Facebook and Instagram publishing endpoints.

## 11. Non-negotiable invariants

1. No secrets in API responses, caches available to browser, logs, or error messages.
2. No browser-to-Meta or browser-to-Frappe network calls.
3. `return_to` must match `X-CW-App-Origin`; no implicit redirect allowlist from env.
4. Frappe validates both RBAC and company scope on every request.
5. Idempotency keys are external IDs/hashes, never generated per retry.
6. Remote mutations require audit entries and explicit confirmation.
7. New API functions must be registered through `workshop/api/whitelist.py` and added to `ERP_METHODS` plus a BFF route before frontend use.
