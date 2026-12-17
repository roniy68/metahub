# MetaHub Meta Business Integration

This app integrates Meta Business capabilities through **local Next.js API routes** (`/api/meta/*`) that proxy to the Frappe `workshop` backend. Browser code never calls Meta Graph or Frappe directly.

## Architecture

- Browser/UI -> `app/api/meta/*` (same-origin Next.js Route Handlers)
- `app/api/meta/*` -> `serverFrappeRequest`/`frappeFetch` -> `ERP_BASE_URL` (`workshop.api.crm_meta.*`, `workshop.api.communications.*`)
- Frappe stores Meta app secrets/tokens in encrypted DocType password fields and performs Graph API calls.
- Next.js stores no Meta tokens and adds no env vars.

## Why this matches the existing backend

`/Users/ahr/WORKPLACE/erp/cw/apps/workshop/workshop/api/crm_meta.py` already provides company-scoped Meta connection management, Facebook Login for Business OAuth, asset discovery/import/sync/subscription, lead events, interactions/conversations, messaging, ads insights/control, and catalog operations. MetaHub reuses that contract.

## Auth / permissions

- Frontend roles:
  - `Meta Manager`: setup, OAuth connect, webhook token, asset import/sync/subscribe/history, ads/catalog mutations, publishing.
  - `Meta Agent`: read/status, inbox, leads view/create-link, send message/template/comment reply, read insights/objects.
- Role mapping is in `lib/auth/roles.ts` and maps to backend CRM/Sales/Marketing/WhatsApp roles.
- Frappe remains the final authorization boundary (`crm_meta` uses CRM role/company checks).

## Local Next.js routes

| Route | Method | Purpose | Frappe method |
|---|---|---|---|
| `/api/meta/status` | GET | Integration status/capabilities | `workshop.api.crm_meta.integration_status` |
| `/api/meta/connection` | POST | Save company Meta connection | `workshop.api.crm_meta.save_connection` |
| `/api/meta/app-profile` | POST | Save shared Meta app profile | `workshop.api.crm_meta.save_app_profile` |
| `/api/meta/oauth/start` | POST | Start Facebook Login OAuth | `workshop.api.crm_meta.oauth_start` |
| `/api/meta/webhook-token` | POST | Generate webhook verify token | `workshop.api.crm_meta.ensure_webhook_token` |
| `/api/meta/assets/available` | GET | Discover granted assets | `workshop.api.crm_meta.available_assets` |
| `/api/meta/assets/import` | POST | Import selected assets | `workshop.api.crm_meta.import_assets` |
| `/api/meta/assets/sync` | POST | Sync assets | `workshop.api.crm_meta.sync_assets` |
| `/api/meta/assets/subscribe` | POST | Subscribe channel webhooks | `workshop.api.crm_meta.subscribe_channel` |
| `/api/meta/leads` | GET | Lead Ads events | `workshop.api.crm_meta.lead_events` |
| `/api/meta/leads/assign` | POST | Assign lead event | `workshop.api.crm_meta.assign_lead_event` |
| `/api/meta/leads/create` | POST | Create/link CRM lead | `workshop.api.crm_meta.create_lead` |
| `/api/meta/interactions` | GET | Interaction list | `workshop.api.crm_meta.interactions` |
| `/api/meta/threads` | GET | Conversation threads | `workshop.api.crm_meta.conversation_threads` |
| `/api/meta/users` | GET | Company assignees | `workshop.api.crm_meta.company_users` |
| `/api/meta/conversations/assign` | POST | Assign conversation | `workshop.api.crm_meta.assign_conversation` |
| `/api/meta/messages/send` | POST | Send message | `workshop.api.crm_meta.send_message` |
| `/api/meta/messages/template` | POST | Send WhatsApp template | `workshop.api.crm_meta.send_template_message` |
| `/api/meta/comments/reply` | POST | Reply to comment | `workshop.api.crm_meta.reply_comment` |
| `/api/meta/history/sync` | POST | Sync history | `workshop.api.crm_meta.sync_history` |
| `/api/meta/objects` | GET | Read asset objects | `workshop.api.crm_meta.asset_objects` |
| `/api/meta/insights` | GET | Read ad insights | `workshop.api.crm_meta.asset_insights` |
| `/api/meta/ads/update` | POST | Update ad object | `workshop.api.crm_meta.update_ad_object` |
| `/api/meta/catalog/save` | POST | Save catalog product | `workshop.api.crm_meta.save_catalog_product` |
| `/api/meta/publish` | POST | Publish Page/IG content | `workshop.api.crm_meta.publish_post` |

## Company context

The workspace uses the existing `cw_company` cookie / `X-CW-Company` header. The UI includes a company selector for Meta workspace context. Backend still validates company access.

## Setup checklist

1. Configure Frappe Meta app profile (`CW Meta App Profile`) with App ID, App Secret, Login for Business config ID, Graph version.
2. Save/select a company connection in MetaHub Setup.
3. Click Connect Meta (OAuth start) and complete Facebook Login for Business.
4. Discover/import assets.
5. Subscribe assets for webhooks.
6. Generate webhook verify token and configure Meta callback URLs:
   - OAuth callback: `.../api/method/workshop.api.crm_meta.oauth_callback`
   - Lead/webhook callback: `.../api/method/workshop.api.crm_meta.lead_webhook`
7. Revisit webhook fields/subscriptions after permissions/assets change.

## Webhook notes

- Inbound messages/comments and Lead Ads are webhook-backed (`CW Meta Interaction`, `CW Meta Lead Event`).
- If webhooks are partially configured, MetaHub shows health/setup guidance but live events may not appear until Meta callbacks are verified and subscribed.
- `workshop.api.communications.meta_webhook*` remains for legacy WhatsApp flows; CRM Meta webhook is the primary Lead/interaction callback.

## Publishing contract

`workshop.api.crm_meta.publish_post` is now implemented (manager-only, company-scoped, audited):

```python
@frappe.whitelist(methods=["POST"])
def publish_post(channel=None, channel_type=None, message=None, caption=None, link=None, image_url=None, video_url=None, media_type=None, published=True, reason=None, confirm=False)
```

Facebook Page publishes to `/{page_id}/feed`, `/photos`, or `/videos`. Instagram creates a media container and then calls `/media_publish`. Publishing requires `confirm`, a change `reason`, a connected/authorized channel, and backend Meta permissions such as `pages_manage_posts` or `instagram_content_publish`.

## Sync targets

MetaHub surfaces and routes records for:
- Customers / CRM leads (Lead Ads and conversation lead creation)
- Leads (`CW Meta Lead Event` -> CRM Lead)
- Conversations & messages (`CW Meta Interaction` threads/messages/comments)
- Jobs / service orders (linkage is via CRM/customer context in backend workflows; no direct Meta->service-order mutation added)
- Catalog items (`CW Meta Channel` Catalogue products)
- Insights (ad account insights)

## Security

- No new env vars.
- No Meta tokens in browser storage/logs.
- No direct browser calls to Meta/Frappe.
- Mutating local routes require same-origin + CSRF and role guards.
- ERP remains source of truth for company scope and authorization.
