# Meta App Setup Guide — JetourBD (and future companies)

How to connect a company-owned Meta app from the developers console, then verify
everything from MetaHub's own UI. One app per company is supported: the app ID,
app secret, and both Login-for-Business configuration IDs (General + WhatsApp
Embedded Signup variations) are stored **per company** on the `CW Meta Connection`
doctype, not globally.

> The old test app (`928897920242186`) and all Pending/Deletion test debris were
> wiped from the site on 2026-12-29. Every Meta table starts empty; setup begins clean.

## 1. Create the app at developers.facebook.com

1. Go to <https://developers.facebook.com/apps> → **Create App**.
2. Use case: **Business** (this gives access to Marketing API, WhatsApp, Login).
3. Name it e.g. `JetourBD` and link the business manager that owns the verified
   Jetour business.

## 2. Configure the app

- **App dashboard → Add products**
  - **Facebook Login for Business** → create a configuration, select the
    permissions you need (`pages_show_list`, `pages_messaging`, `business_management`,
    `whatsapp_business_messaging`, `whatsapp_business_management`,
    `ads_management`, `ads_read`, `catalog_management`, `leads_retrieval`), and
    copy its **configuration ID** — MetaHub requires this; OAuth cannot start without it.
  - **Choose the login variation** (General vs WhatsApp Embedded Signup). This is
    **permanent per configuration** — a different variation means creating another
    configuration (an app may have several).
    - **General**: the standard "log in and grant access" flow — clients log in,
      pick business assets (Pages, ad accounts, Instagram) and approve permissions.
      Use it for Page/ads/catalog/leads management; this is the ID MetaHub stores
      on the company connection (Setup → Step 1).
    - **WhatsApp Embedded Signup**: a guided flow that sets up or connects the
      client's WhatsApp Business account and phone number; you also pick which
      products to include (Cloud API, Marketing Messages). Required for MetaHub's
      embedded-signup WhatsApp onboarding.
    - **Need both?** Create two configurations in the same app — one of each
      variation. MetaHub has a dedicated field for each ID: Setup → Step 1
      "Login configuration ID (General variation)" (required — feeds the OAuth
      connect dialog) and "Embedded signup configuration ID (WhatsApp variation)"
      (**optional** — only needed for WhatsApp embedded-signup onboarding; leave
      it blank otherwise) — on both the company connection form and the shared
      platform app form.
      Meta's console may render the two options as "Label"/"Label2" — those are
      stray placeholder labels, not real option names.
  - **WhatsApp** (for the phone number you want to operate).
  - **Marketing API / Tools** if you'll run ads or catalogs.
- **Settings → Basic**
  - Copy the **App ID** and generate/copy the **App Secret**.
  - Register the legal URLs once the pages are live (Meta requires these before
    Advanced Access): Privacy Policy URL `/privacy-policy`, Terms of Service URL
    `/terms`, and User Data Deletion `/data-deletion` on the deployed origin.
    The wizard's **How do I set up my own Meta app?** overlay has copy-ready
    chips for all three (step "Register the legal URLs").
- **Facebook Login → Settings**
  - Add **Valid OAuth Redirect URIs**:
    `https://continental-motor.com/api/method/workshop.api.crm_meta.oauth_callback`
  - Keep "Client OAuth login" / "Allow implicit granting" off unless needed.
- **App status → LIVE (required for OAuth connect)**: the Facebook Login for
  Business `config_id` flow MetaHub uses is **refused while the app is in
  Development/Sandbox mode** — Facebook completes the dialog interaction and then
  redirects to the callback with `error=access_denied&error_description=Permissions
  error`, *even for an App Admin*. Toggle the app status to **Live** (App
  Dashboard → top-right status toggle → "On"/Live). Confirmed cause:
  <https://stackoverflow.com/q/77079220> (same error string, same config_id
  flow). Note the string is Facebook's *generic* denial — it is also emitted when
  a user clicks cancel — so if connect still fails after going Live, check the
  next item.
- **Login configuration must carry permissions**: an empty Login-for-Business
  configuration is rejected ("This app needs at least one supported permission").
  Open the configuration and confirm at least one permission is assigned
  (e.g. `pages_show_list`, `pages_messaging`, `business_management`).
- **App Review / Advanced Access**: in Live mode role holders (Admin/Developer/
  Tester) can authorize immediately; non-role users still need the permissions to
  be approved. Approve/apply for Advanced Access when going live for non-role
  users (tracked in task #13). Facebook Login for Business requires
  `public_profile` on **Advanced Access**; clicking "Get Advanced Access" opens
  Meta's data-handling questionnaire (data processors, data controller entity +
  country, national-security requests, request policies).
  The overlay checklist step **"Request Advanced Access + answer the
  data-handling questionnaire"** lists every question with a recommended answer —
  answer them truthfully; they are a legal statement to Meta.

## 3. Enter credentials in MetaHub (per company)

1. Open MetaHub (`http://localhost:3000` dev, or the deployed
   `meta.continental-motor.com`), sign in, and switch the company context to
   **Jetour BD** (company switcher in the sidebar).
2. Go to **Meta → Setup** tab (a numbered wizard — 4 steps, top to bottom):
   - **Step 1 App credentials**: choose **Own app for this company**, then enter
     Connection name (`Jetour BD · Facebook`), App ID, App Secret, Login
     configuration ID (General variation), optionally the Embedded signup
     configuration ID (WhatsApp variation), Graph API version (`v24.0`) →
     **Save company connection**.
     The **How do I set up my own Meta app?** button next to Save opens an
     overlay checklist that walks through the developers console steps below,
     with the OAuth redirect URI copyable in one click (ticks persist per
     company on the device).
   - If instead you want one platform-wide app for every company, choose
     **Platform default app** and fill the shared profile there.
3. **Generate webhook verify token** (Setup tab) and copy it.
4. In the Meta console → App dashboard → **Webhooks**: set the callback URL to the
   one shown in MetaHub Setup (Lead webhook URL), paste the verify token, and
   subscribe to the fields you want (messages, leads).

### Choosing how a company connects (Setup → step 4)

Step 4 of the setup wizard has a **How does {company} connect?** selector with
three per-company methods:

| Method | What it does | When to use |
| --- | --- | --- |
| **Facebook business login** | Opens the OAuth consent dialog (Login for Business configuration) and stores the user token server-side | Default once the app is **Live** and approved |
| **System user token** | Paste a System User (or long-lived page) access token; stored write-only on that company's connection | While the app is in Development mode / under review — every Meta operation for the company resolves this token server-side |
| **Manual credentials** | App ID + App Secret from the Meta console on the company's connection (step 1 form) | You have console values but OAuth is blocked |

Token resolution order for channel operations: the channel's own OAuth token →
the company connection's effective token (OAuth or System User) → the
platform-wide System User token. Tokens are write-only: never returned to the
browser, never logged, never committed.

## 4. Verify from MetaHub UI (the checks that matter)

| Check | Where | Expected |
| --- | --- | --- |
| OAuth dialog opens & approves | Overview → **Connect Facebook** | Facebook consent screen with your app name; after approve you land back in MetaHub |
| Connection status flips | Overview → Connection status card | Status `Connected`, authorization shows granted scopes |
| Assets fetched | Setup → **Discover available assets** | Pages, WhatsApp numbers, ad accounts, catalogs listed |
| Import works | Setup → select assets → **Import selected assets** | Channels appear in Overview with Subscribe/Sync actions |
| Go-live checklist | Overview → checklist | Steps tick as status moves off Pending |
| **Live Meta verification** | Setup → **Live verification against Meta** → **Run checks** | Server-side Graph checks: `app-credentials` (App ID+secret accepted), `webhooks` (subscription registered against the app), `permissions` (scopes actually granted via debug_token), `login-configuration` (saved; console-enforced) |

The live-verification panel calls `workshop.api.crm_meta.verify_app_setup`, which
talks to the Graph API from the server (never the browser) and returns a per-item
`ok / warn / fail / missing / pending` report. Tokens and secrets never leave the
server. Re-run it after each console change — it is the authoritative answer to
"which of these steps are actually done".

If OAuth fails, the callback returns an actionable error (e.g.
`META_LOGIN_CONFIGURATION_REQUIRED` or a "Needs Reauthorization" message naming
the missing permission) — fix the named item in the console and hit
**Reconnect** on the connection.

## 5. Repeating for other companies

Each additional company gets its own app (or, if you choose, reuses this app by
copying the same App ID/secret into that company's connection — app IDs are
company-specific in the data model either way). Repeat steps 1–4 with the company
switcher set to that company. Nothing is global, so wiping one company's
credentials does not affect another.