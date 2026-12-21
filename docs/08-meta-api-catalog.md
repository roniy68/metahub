# MetaHub Meta API catalog

This is the executable contract between the Next.js BFF and the Frappe backend. Backend endpoints are always `/api/method/workshop.api.<module>.<function>`; browser code only calls the BFF routes in section 4.

See `docs/07-meta-backend-architecture.md` for responsibilities and data model, and `docs/06-meta-connect-and-load.md` for the OAuth redirect sequence.

## 1. Conventions

- `Mgr`: `_require_manager()` — login and Meta manager role/flag.
- `Act`: `_require_activity()` — login and CRM/marketing/service role; returns whether the caller is also a manager. Non-managers are limited to assigned records.
- `ReqCo(x)`: `require_company_access(x)`.
- `DocCo`: company is derived from the stored record and rechecked.
- `Allowed`: `allowed_company_ids()`.
- `WA`: `require_whatsapp_user()`.
- `R`: read only. `L`: local Frappe/cache writes. `M`: remote Meta mutation.
- Every endpoint is registered in `workshop/api/whitelist.py`. Private helpers (leading `_`) are not callable.
- Response envelope: `{ message: T }` in Frappe, unwrapped by `lib/api/erp-proxy.ts` into `T` for the browser.
- Errors: `{ error: { code, message, fields } }` with a meaningful HTTP status.

## 2. Backend endpoints

### 2.1 `workshop.api.crm_meta`

| Method | HTTP | Signature | Guards | Purpose | Mode |
|---|---|---|---|---|---|
| `integration_status` | GET | `(company=None, connection=None)` | `Mgr`, `ReqCo` if supplied | Connections, channels, capabilities, setup state, webhook health. No secrets. | R |
| `bootstrap_shared_app_profile` | POST | `(company="Asian Holdings")` | `Mgr`, `ReqCo` | Promote existing company app config into shared profile. | L |
| `save_app_profile` | POST | `(data=None, **kwargs)` | `Mgr` | Create/update shared app profile. | L |
| `save_connection` | POST | `(data=None, **kwargs)` | `Mgr`, `ReqCo(payload.company)` | Create/update one company connection. | L |
| `ensure_webhook_token` | POST | `(company=None, connection=None)` | `Mgr`, `ReqCo` | Generate webhook verify token and return callback URL. | L |
| `save_channel` | POST | `(data=None, **kwargs)` | `Mgr`, `ReqCo(payload.company)`, `DocCo` on update | Create/update channel asset mapping. | L |
| `oauth_start` | POST | `(company=None, scopes=None, connection=None, return_to=None)` | `Mgr`, `ReqCo`, `_valid_return_to` | Legacy OAuth URL with 600s state. | L |
| `connect_start` | POST | `(company=None, name=None, connection=None, scopes=None, return_to=None)` | `Mgr`, `ReqCo`, `_valid_return_to` | Create/select a company account and return Login for Business URL. | L |
| `oauth_callback` | GET, guest | `(code=None, state=None, error=None, error_description=None)` | Cached state, `ReqCo(context.company, context.user)` | Exchange code, save token, import/subscribe assets, redirect to UI. | M+L |
| `available_assets` | GET | `(company=None, connection=None)` | `Mgr`, `ReqCo` | Preview granted Pages, WhatsApp, ad, catalogue, Instagram assets. | R |
| `import_assets` | POST | `(company=None, connection=None, asset_ids=None)` | `Mgr`, `ReqCo` | Persist selected assets as channels. | L |
| `sync_assets` | POST | `(company=None, connection=None)` | `Mgr`, `ReqCo` | Refresh channels/status from stored authorization. | L |
| `subscribe_channel` | POST | `(channel=None, fields=None)` | `Mgr`, `DocCo` | Register `subscribed_apps` for Page/Instagram/WhatsApp. | M+L |
| `lead_webhook` | GET/POST, guest | `(data=None, **kwargs)` | HMAC signature / hub token | Verify or ingest signed Meta webhook. | L |
| `lead_events` | GET | `(company=None, page=1, page_size=25, search=None)` | `Act`, `ReqCo` or `Allowed` | Paginated imported lead events. | R |
| `assign_lead_event` | POST | `(event_id=None, assigned_to=None, note=None)` | `Mgr`, `DocCo` | Route a lead event to an active employee. | L |
| `asset_objects` | GET | `(channel=None, object_type="campaigns", search=None, limit=50, after=None)` | `Act`, `DocCo` | Campaigns/adsets/ads, catalog products/sets, IG media, Page posts, WA templates. | R |
| `asset_insights` | GET | `(channel=None, object_id=None, level="account", date_preset="last_30d", time_range=None)` | `Act`, `DocCo` | Read-only ad performance insights. | R |
| `update_ad_object` | POST | `(channel=None, object_id=None, object_type="campaign", status=None, daily_budget=None, lifetime_budget=None, reason=None, confirm=False)` | `Mgr`, `DocCo` | Audited status/budget change. | M |
| `save_catalog_product` | POST | `(channel=None, product_id=None, retailer_id=None, name=None, description=None, price=None, currency=None, availability=None, condition=None, url=None, image_url=None, brand=None, category=None, reason=None, confirm=False)` | `Mgr`, `DocCo` | Create/update catalogue product. | M |
| `publish_post` | POST | `(channel=None, channel_type=None, message=None, caption=None, link=None, image_url=None, video_url=None, media_type="AUTO", published=True, reason=None, confirm=False)` | `Mgr`, `DocCo` | Publish Page feed post or IG image/video/reel/story. | M |
| `create_lead` | POST | `(event_id=None, interaction_id=None)` | `Act`, `DocCo`, non-manager assignment | Create CRM Lead from event/interaction. | L |
| `interactions` | GET | `(company=None, event_type=None, page=1, page_size=50, search=None)` | `Act`, `ReqCo` or `Allowed` | Raw interaction stream. | R |
| `company_users` | GET | `(company=None, search=None)` | `Mgr`, `ReqCo` | Active employees for routing. | R |
| `conversation_threads` | GET | `(company=None, page=1, page_size=50, search=None)` | `Act`, `ReqCo` or `Allowed` | Grouped interaction threads. | R |
| `assign_conversation` | POST | `(conversation_id=None, interaction_id=None, assigned_to=None, company=None, note=None)` | `Mgr`, `DocCo` | Bulk-reassign interactions for a thread. | L |
| `send_message` | POST | `(channel=None, recipient_id=None, message=None)` | `Act`, `DocCo`, non-manager assignment | Send text via WA/Page/IG and store interaction. | M+L |
| `send_template_message` | POST | `(channel=None, recipient_id=None, template_name=None, language_code="en_US", components=None)` | `Act`, `DocCo`, non-manager assignment | Send approved WhatsApp template. | M+L |
| `reply_comment` | POST | `(channel=None, comment_id=None, message=None)` | `Act`, `DocCo`, non-manager ownership | Reply to Facebook/Instagram comment. | M |
| `sync_history` | POST | `(channel=None, kind="posts", limit=50)` | `Mgr`, `DocCo` | Import existing posts/comments/chats into interactions. | L |
| `load_all` | GET | `(company=None, backfill=0)` | `Mgr`, `ReqCo` | One-shot workspace payload; optional bounded history backfill. | R/L |

`load_all` response shape:

```ts
{
  company: string
  status: MetaIntegrationStatus
  connections: Array<MetaConnection & { channelCount: number }>
  channels: MetaChannel[]
  inbox: { threads: MetaConversationThread[]; threadTotal: number; leads: MetaLeadEvent[]; leadTotal: number }
  webhook: Record<string, unknown>
  backfill: { attempted: number; imported: number; skipped: number } | null
}
```

### 2.2 `workshop.api.meta_inbox`

| Method | HTTP | Signature | Guards | Purpose |
|---|---|---|---|---|
| `contacts` | GET | `(company=None, page=1, page_size=25, search=None, tag=None, channel=None)` | `Act`, company scope | Paginated contacts; explicit company triggers bounded backfill. |
| `save_contact` | POST | `(data=None, **kwargs)` | `Mgr`, `ReqCo(payload.company)` | Create/update contact profile. |
| `set_contact_tags` | POST | `(contact=None, tags=None, company=None)` | `Mgr`, `ReqCo`, `DocCo` | Replace tag child rows. |
| `conversations` | GET | `(company=None, page=1, page_size=50, status=None, channel=None, assigned_to=None, search=None)` | `Act`, company scope; non-managers forced to own assignment | Paginated conversations; explicit company triggers bounded backfill. |
| `conversation_detail` | GET | `(conversation=None, page=1, page_size=50, company=None)` | `Act`, `DocCo`, non-manager assignment | Conversation, contact DTO, and paginated messages. |
| `assign_conversation` | POST | `(conversation=None, assigned_to=None, note=None, company=None)` | `Mgr`, `ReqCo`, `DocCo` | Assign to active company employee; ToDo/audit/realtime. |
| `set_conversation_status` | POST | `(conversation=None, status=None, company=None)` | `Act`, `DocCo` | Set `Open`, `Pending`, `Resolved`, or `Archived`. |
| `send_inbox_message` | POST | `(conversation=None, message=None, template_name=None, language_code="en_US", components=None, company=None)` | `Act`, `DocCo`, non-manager assignment | Send text/template and store outbound `CW Meta Message`. |

`conversation_detail` nests messages under `messages: Paginated<MetaMessage>`; the list endpoints also return `{ data, total, page, pageSize }` plus `meta` from the shared helper.

### 2.3 `workshop.api.meta_webhooks`

| Method | HTTP | Signature | Guards | Purpose |
|---|---|---|---|---|
| `events` | GET | `(company=None, page=1, page_size=25, status=None, search=None)` | `Mgr`, `ReqCo` or `Allowed` | Paginated webhook event log. |
| `retry` | POST | `(data=None, **kwargs)` | `Mgr`, `ReqCo(payload.company)`, event company equality | Replay `Received`, `Failed`, or `Retrying` event; max 3 attempts. |

### 2.4 `workshop.api.communications` (Meta/WhatsApp subset)

| Method | HTTP | Guards | Purpose |
|---|---|---|---|
| `meta_configuration_status` | GET | `WA` | Non-secret WhatsApp settings diagnostics. |
| `send_whatsapp` | POST | `WA`, direction validation, company resolution | Log manual WhatsApp or delegate to Meta send. |
| `send_meta_whatsapp` | POST | `WA`, company resolution | Send text via legacy singleton and store `CW WhatsApp Log`. |
| `meta_webhook_verify` | GET, guest | Hub token | Legacy webhook verification. |
| `meta_webhook` | GET/POST, guest | Hub token / HMAC | Legacy WhatsApp webhook into logs and compatibility interactions. |
| `whatsapp_list` | GET | `WA`, company filter | Paginated WhatsApp logs. |
| `whatsapp_threads` | GET | `WA`, company filter | Latest message per phone with unread count. |
| `start_whatsapp_call` | POST | `WA`, LiveKit config | Create LiveKit room token for call UI. |

## 3. Frontend BFF routes

All routes are dynamic, validate bodies with Zod when POST, call `requireApiRole(...)`, and use `ERP_METHODS`. `includeCompany` injects company from query/body/header/cookie through `proxyErpJson`.

| Route | Verb | Roles | Upstream method | includeCompany | Request essentials |
|---|---|---|---|---|---|
| `/api/meta/status` | GET | Manager | `crm_meta.integration_status` | yes | `company`, `connection` |
| `/api/meta/load-all` | GET | Manager | `crm_meta.load_all` | yes | `company`, `backfill` |
| `/api/meta/connect/start` | POST | Manager | `crm_meta.connect_start` | yes | `company?`, `name?`, `connection?`, `scopes?`, `return_to?` (URL) |
| `/api/meta/oauth/start` | POST | Manager | `crm_meta.oauth_start` | yes | `company?`, `connection?`, `scopes?` |
| `/api/meta/app-profile` | POST | Manager | `crm_meta.save_app_profile` | no | `appId`, `loginConfigurationId`, optional secret/version/notes |
| `/api/meta/connection` | POST | Manager | `crm_meta.save_connection` | yes | `name`, optional id/company/credentials/enabled |
| `/api/meta/webhook-token` | POST | Manager | `crm_meta.ensure_webhook_token` | yes | `company?`, `connection?` |
| `/api/meta/assets/available` | GET | Manager | `crm_meta.available_assets` | yes | `company`, `connection` |
| `/api/meta/assets/import` | POST | Manager | `crm_meta.import_assets` | yes | `asset_ids: string[]` (min 1), `company?`, `connection?` |
| `/api/meta/assets/sync` | POST | Manager | `crm_meta.sync_assets` | yes | `company?`, `connection?` |
| `/api/meta/assets/subscribe` | POST | Manager | `crm_meta.subscribe_channel` | no | `channel`, `fields?` |
| `/api/meta/objects` | GET | Manager, Agent | `crm_meta.asset_objects` | yes | `channel`, `object_type`, `search`, `limit`, `after` |
| `/api/meta/insights` | GET | Manager, Agent | `crm_meta.asset_insights` | yes | `channel`, `object_id`, `level`, `date_preset`, `time_range` |
| `/api/meta/ads/update` | POST | Manager | `crm_meta.update_ad_object` | no | `channel`, `object_id`, `object_type?`, `status?`, budgets?, `reason`, `confirm` |
| `/api/meta/catalog/save` | POST | Manager | `crm_meta.save_catalog_product` | no | `channel`, `retailer_id`, `name`, optional fields, `reason`, `confirm` |
| `/api/meta/publish` | POST | Manager | `crm_meta.publish_post` | no | `channel`, `channel_type`, content, `media_type?`, `published?`, `reason`, `confirm` |
| `/api/meta/leads` | GET | Manager, Agent | `crm_meta.lead_events` | yes | `company`, `page`, `page_size`, `search` |
| `/api/meta/leads/assign` | POST | Manager | `crm_meta.assign_lead_event` | no | `event_id`, `assigned_to?`, `note?` |
| `/api/meta/leads/create` | POST | Manager, Agent | `crm_meta.create_lead` | no | `event_id?` or `interaction_id?` (one required) |
| `/api/meta/interactions` | GET | Manager, Agent | `crm_meta.interactions` | yes | `company`, `event_type`, `page`, `page_size`, `search` |
| `/api/meta/threads` | GET | Manager, Agent | `crm_meta.conversation_threads` | yes | `company`, `page`, `page_size`, `search` |
| `/api/meta/conversations/assign` | POST | Manager | `crm_meta.assign_conversation` | yes | `conversation_id?`, `interaction_id?`, `assigned_to?`, `note?` |
| `/api/meta/users` | GET | Manager | `crm_meta.company_users` | yes | `company`, `search` |
| `/api/meta/messages/send` | POST | Manager, Agent | `crm_meta.send_message` | no | `channel`, `recipient_id`, `message` |
| `/api/meta/messages/template` | POST | Manager, Agent | `crm_meta.send_template_message` | no | `channel`, `recipient_id`, `template_name`, `language_code?`, `components?` |
| `/api/meta/comments/reply` | POST | Manager, Agent | `crm_meta.reply_comment` | no | `channel`, `comment_id`, `message` |
| `/api/meta/history/sync` | POST | Manager | `crm_meta.sync_history` | no | `channel`, `kind?`, `limit?` (1–100) |
| `/api/meta/inbox/contacts` | GET | Manager, Agent | `meta_inbox.contacts` | yes | `company`, `page`, `page_size`, `search`, `tag`, `channel` |
| `/api/meta/inbox/contacts/save` | POST | Manager | `meta_inbox.save_contact` | yes | `channel`, `id?`, `company?`, contact fields |
| `/api/meta/inbox/contacts/tags` | POST | Manager | `meta_inbox.set_contact_tags` | yes | `contact`, `tags: string[]` |
| `/api/meta/inbox/conversations` | GET | Manager, Agent | `meta_inbox.conversations` | yes | `company`, `page`, `page_size`, `status`, `channel`, `assigned_to`, `search` |
| `/api/meta/inbox/conversations/detail` | GET | Manager, Agent | `meta_inbox.conversation_detail` | yes | `conversation`, `company?`, `page`, `page_size` |
| `/api/meta/inbox/conversations/assign` | POST | Manager | `meta_inbox.assign_conversation` | yes | `conversation`, `company?`, `assigned_to?`, `note?` |
| `/api/meta/inbox/conversations/status` | POST | Manager, Agent | `meta_inbox.set_conversation_status` | yes | `conversation`, `status`, `company?` |
| `/api/meta/inbox/messages/send` | POST | Manager, Agent | `meta_inbox.send_inbox_message` | yes | `conversation`, `message?` or `template_name?`, `language_code?`, `components?` |
| `/api/meta/events` | GET | Manager | `meta_webhooks.events` | yes | `company`, `page`, `page_size`, `status`, `search` |
| `/api/meta/events/retry` | POST | Manager | `meta_webhooks.retry` | yes | `event`, `company?` |

| `/api/meta/automations` | GET/POST | Manager | `meta_automation.list_rules` / `save_rule` | yes | list/save automation rules (execution engine pending) |
| `/api/meta/automations/save` | POST | Manager | `meta_automation.save_rule` | yes | rule save |
| `/api/meta/broadcasts` | GET/POST | Manager | `meta_broadcasts.list_broadcasts` / `save_broadcast` | yes | list/save broadcasts (dispatch worker pending) |
| `/api/meta/broadcasts/save` | POST | Manager | `meta_broadcasts.save_broadcast` | yes | broadcast save (confirm required for queued/sending/sent) |

Notes:

- Two assignment surfaces are intentional: `/api/meta/conversations/assign` reassigns raw interaction threads; `/api/meta/inbox/conversations/assign` routes unified inbox records.
- `ERP_METHODS.metaConfigurationStatus` exists in `lib/config.ts` but has no BFF route yet; use the status endpoint above for UI.
- Automation/broadcast routes are wired as safe MVP CRUD; rule execution and broadcast delivery workers are intentionally pending.

## 4. Frontend DTOs

Defined in `lib/types.ts`:

```ts
type MetaConnection = {
  id: string; name: string; company: string; status: string; enabled: boolean
  appId?: string; loginConfigurationId?: string; tokenConfigured: boolean
  channels?: number; lastError?: string
}

type MetaChannel = {
  id: string; company: string; connection: string; type: string; name: string
  externalId: string; status: string; enabled: boolean; tokenConfigured: boolean
  pageId?: string; instagramAccountId?: string; phoneNumberId?: string
  defaultAssignee?: string; scopes?: string
}

type MetaIntegrationStatus = {
  oauthAvailable: boolean; authorizationConfigured: boolean
  connections: MetaConnection[]; channels: MetaChannel[]
  capabilities: string[]; webhookHealth: Record<string, unknown>
  setup: Record<string, boolean>
}

type MetaInteraction = {
  id: string; channel: string; company: string; eventType: string
  conversationId: string; direction: string; senderName: string
  senderContact: string; messageText: string; crmLead: string
  status: string; receivedAt: string
}

type MetaConversationThread = {
  conversationId: string; channel: string; company: string
  participant: string; messageCount: number; lastMessage: string
  lastMessageAt: string; assignedTo: string; lead: string
}

type MetaLeadEvent = {
  id: string; metaLeadId: string; channel: string; company: string
  formId: string; campaignId: string; adsetId: string; adId: string
  assignedTo: string; status: string; crmLead: string; receivedAt: string
}

type MetaCompanyUser = { id: string; email: string; fullName: string; employee: string; company: string }

type MetaConnectionSummary = MetaConnection & { channelCount: number }

type MetaConnectStart = {
  url: string; stateExpiresIn: number; redirectUri: string
  connection: { id: string; name: string; company: string; status: string }
}

type MetaLoadAll = {
  company: string; status: MetaIntegrationStatus
  connections: MetaConnectionSummary[]; channels: MetaChannel[]
  inbox: {
    threads: MetaConversationThread[]; threadTotal: number
    leads: MetaLeadEvent[]; leadTotal: number
  }
  webhook: Record<string, unknown>
  backfill: { attempted: number; imported: number; skipped: number } | null
}
```

Client-local helper types in `lib/meta/client.ts`: `MetaAssetOption`, `MetaCatalogProduct`, `MetaInsight`.

Suggested additions for the inbox UI:

```ts
type MetaContact = {
  id: string; contactKey: string; company: string; channel: string
  externalUserId: string; displayName?: string; phone?: string; email?: string
  consentStatus: string; tags: string[]; crmLead?: string; crmCustomer?: string
}

type MetaMessage = {
  id: string; externalMessageId: string; conversation: string; channel: string
  direction: string; messageType: string; text?: string; templateName?: string
  status: string; sentAt: string
}

type MetaConversation = {
  id: string; conversationKey: string; company: string; channel: string
  contact: string; externalConversationId: string; status: string
  priority: string; assignedTo?: string; tags: string[]; unreadCount: number
  lastMessageAt?: string; lastMessage?: string
}

type MetaWebhookEvent = {
  id: string; eventHash: string; company?: string; entryId?: string
  eventType?: string; status: string; attempts: number; accepted: number
  errorMessage?: string; payload: Record<string, unknown>
  receivedAt: string; processedAt?: string
}
```

## 5. Error codes

Common: `AUTH_REQUIRED`, `PERMISSION_DENIED`, `COMPANY_REQUIRED`, `COMPANY_ACCESS_DENIED`, `VALIDATION_ERROR`, `NOT_FOUND`.

Roles/setup: `META_MANAGER_REQUIRED`, `META_ACTIVITY_REQUIRED`, `META_APP_NOT_CONFIGURED`, `META_CREDENTIALS_INCOMPLETE`, `META_LOGIN_CONFIGURATION_REQUIRED`, `META_REAUTH_REQUIRED`.

Connections/assets: `META_CONNECTION_NOT_FOUND`, `META_CONNECTION_ACCESS_DENIED`, `META_CONNECTION_LIMIT`, `META_SHARED_PROFILE_REQUIRED`, `META_SHARED_PROFILE_SOURCE_REQUIRED`, `META_APP_SECRET_REQUIRED`, `META_APP_SECRET_INVALID`, `META_RETURN_URL_INVALID`, `META_CHANNEL_NOT_FOUND`, `META_CHANNEL_DISABLED`, `META_CHANNEL_TYPE_MISMATCH`, `META_PAGE_TOKEN_INVALID`, `META_ASSET_DISCOVERY_FAILED`, `META_ASSETS_REQUIRED`, `META_ASSET_IMPORT_FAILED`, `META_SUBSCRIPTION_FAILED`, `META_SUBSCRIPTION_UNSUPPORTED`, `META_INSTAGRAM_PAGE_TOKEN_REQUIRED`.

Webhook/lead/interaction: `META_WEBHOOK_FORBIDDEN`, `META_WEBHOOK_INVALID_SIGNATURE`, `META_WEBHOOK_INVALID_PAYLOAD`, `META_LEAD_EVENT_NOT_FOUND`, `META_SOURCE_NOT_FOUND`, `META_LEAD_ACCESS_DENIED`, `META_LEAD_DATA_UNAVAILABLE`, `META_LEAD_CREATE_FAILED`, `META_ASSIGNEE_INVALID`, `META_INBOX_ACCESS_DENIED`, `META_CONTACT_INVALID`, `META_CONVERSATION_STATUS_INVALID`, `META_INBOX_RECIPIENT_REQUIRED`, `META_WEBHOOK_EVENT_REQUIRED`, `META_WEBHOOK_EVENT_ACCESS_DENIED`, `META_WEBHOOK_EVENT_NOT_RETRYABLE`, `META_WEBHOOK_EVENT_MAX_ATTEMPTS`, `META_AUTOMATION_ACCESS_DENIED`, `META_AUTOMATION_TRIGGER_INVALID`, `META_BROADCAST_ACCESS_DENIED`, `META_BROADCAST_STATUS_INVALID`.

Ads/catalog/publish/messaging/history: `META_OBJECT_TYPE_UNSUPPORTED`, `META_OBJECTS_FAILED`, `META_INSIGHTS_UNSUPPORTED`, `META_INSIGHTS_LEVEL_INVALID`, `META_INSIGHTS_OBJECT_REQUIRED`, `META_INSIGHTS_FAILED`, `META_AD_ACCOUNT_REQUIRED`, `META_OBJECT_REQUIRED`, `META_CONFIRMATION_REQUIRED`, `META_STATUS_INVALID`, `META_BUDGET_INVALID`, `META_UPDATE_EMPTY`, `META_CHANGE_REASON_REQUIRED`, `META_OBJECT_UPDATE_FAILED`, `META_CATALOGUE_REQUIRED`, `META_PRODUCT_REQUIRED`, `META_PRICE_INVALID`, `META_PRODUCT_SAVE_FAILED`, `META_MEDIA_TYPE_UNSUPPORTED`, `META_POST_CONTENT_REQUIRED`, `META_PAGE_REQUIRED`, `META_INSTAGRAM_REQUIRED`, `META_POST_MEDIA_REQUIRED`, `META_POST_CONTAINER_FAILED`, `META_POST_PUBLISH_FAILED`, `META_CONVERSATION_REQUIRED`, `META_CONVERSATION_NOT_FOUND`, `META_CONVERSATION_ACCESS_DENIED`, `META_MESSAGE_INVALID`, `META_CHANNEL_NOT_CONNECTED`, `META_MESSAGE_FAILED`, `META_TEMPLATE_INVALID`, `META_TEMPLATE_UNSUPPORTED`, `META_TEMPLATE_SEND_FAILED`, `META_COMMENT_ACCESS_DENIED`, `META_COMMENT_INVALID`, `META_COMMENT_FAILED`, `META_HISTORY_FAILED`.

Legacy WhatsApp/LiveKit: `META_NOT_CONFIGURED`, `META_COMPANY_NOT_CONFIGURED`, `META_DISABLED`, `META_REQUEST_FAILED`, `META_SEND_FAILED`, `LIVEKIT_UNAVAILABLE`, `LIVEKIT_DISABLED`, `LIVEKIT_NOT_CONFIGURED`, `LIVEKIT_TOKEN_FAILED`.

## 6. Adding an endpoint checklist

1. Write the Frappe function with explicit guards and stable error codes.
2. Keep it in an `API_MODULES` entry in `workshop/api/whitelist.py`.
3. Add `ERP_METHODS.<key>` in `lib/config.ts`.
4. Add a Zod-validated BFF route under `app/api/meta/**`.
5. Add a typed method to `lib/meta/client.ts` and a DTO to `lib/types.ts`.
6. Add a backend test in `workshop/tests/` and update this catalog.
7. Run `npm run typecheck && npm run lint && npm run build` and `bench --site cw.dotech.biz run-tests --app workshop`.
