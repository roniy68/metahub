# Privacy Policy — DRAFT

> **⚠️ DRAFT — REQUIRES LEGAL REVIEW BEFORE PUBLICATION.**
> This document is a technical draft written by the engineering team to unblock Meta App Review. It is **not** legal advice and must be reviewed and adapted by qualified counsel before being served at the public URL `https://<frontend-domain>/privacy-policy`. Placeholders are marked `[LIKE THIS]`. Do not submit for App Review with placeholder text still in place.
>
> Planned public route: `app/privacy-policy/page.tsx` (frontend team, in progress). The page must be publicly reachable without authentication — it must NOT live under `app/(app)/`, which enforces `requireUser()`.

---

# Privacy Policy for [PRODUCT NAME]

**Effective date:** [DATE]
**Data controller:** [LEGAL ENTITY NAME], [REGISTERED ADDRESS], [COUNTRY]
**Contact:** [PRIVACY CONTACT EMAIL] · [SUPPORT URL]

This policy describes how [PRODUCT NAME] ("we", "the product") collects, uses, and protects personal data when you interact with us through messaging channels, lead forms, or social platforms connected via Meta (Facebook, Instagram, WhatsApp, Messenger).

## 1. Who we are and the data we process

We operate [PRODUCT NAME], a business dashboard that lets organizations manage their own Meta business assets: responding to customer messages, receiving lead-form submissions, and managing ads and catalogues. In this role:

- For **message content and lead submissions you send us**, the organization you are contacting is the controller of your personal data, and we act as their **processor** on their behalf.
- For **operational data about our own customers and website visitors**, we act as the **controller**.

Where you are a customer of a business using this product, your rights requests should in the first instance be directed to that business; we will assist them in fulfilling them.

## 2. Data categories we collect via the Meta integration

| Category | Examples | Source |
|---|---|---|
| **Message content** | Text of messages you send over WhatsApp, Messenger, or Instagram Direct Messages; delivery/read status metadata | Meta Cloud API / Graph webhooks delivered to our ingestion endpoint |
| **Lead ads data** | Form fields you submit in a lead generation form (e.g. name, phone, email, answers to form questions) | Meta leadgen webhook events |
| **Contact identifiers** | Messenger/Instagram PSID (Page-scoped ID), WhatsApp phone number, Instagram Business ID, Facebook Page ID | Meta webhook payloads and OAuth-authorized asset data |
| **Ad campaign metadata** | Campaign, ad set, and ad performance metrics for the ad accounts a business connects | Meta Marketing API, using tokens the business owner authorized |
| **Business asset metadata** | Connected Facebook Pages, WhatsApp Business Accounts, Instagram accounts, catalogues | OAuth authorization performed by the business owner |
| **Account data (our customers)** | Name, work email, role, session cookie (`sid`, HttpOnly, server-owned) | Our own login system |

We do **not** collect: payment card data, government identifiers, or special-category data (health, religion, etc.) through the Meta integration. [ADJUST IF THE PRODUCT'S SCOPE CHANGES.]

## 3. Purposes of processing

- **Providing the service**: routing your messages to the business dashboard, storing conversation history for the connected business, delivering automated replies the business configured.
- **Lead management**: storing lead-form submissions so the connected business can follow up.
- **Analytics and reporting**: aggregating message and campaign metrics shown to the connected business.
- **Security and abuse prevention**: rate limiting, webhook signature verification, deduplication of events.
- **Legal compliance**: retaining records where required by law.

## 4. Legal basis (framing — confirm with counsel per jurisdiction)

- **Contract / performance of a service**: processing necessary to deliver messaging and lead features to the connected business and its customers.
- **Legitimate interests**: security, abuse prevention, service improvement — balanced against your rights.
- **Consent**: where required (e.g. marketing messages you have opted into; some jurisdictions require explicit consent for messaging). Business-initiated WhatsApp/Messenger messages are sent only where the user has interacted with the business or opted in; opt-out is honored [DESCRIBE ACTUAL OPT-OUT MECHANISM — e.g. reply STOP].
- **GDPR Art. 6 framing for EU/UK users**: [COUNSEL TO CONFIRM controller/processor mapping and any Art. 9 special-category exposure from free-text messages.]

## 5. Retention

- **Message and lead data**: retained for [RETENTION PERIOD — e.g. the duration of the business relationship + N months], then deleted or anonymized. [COUNSEL TO SET PER PER-JURISDICTION RULE.]
- **Webhook event logs**: retained [PERIOD] for debugging and replay, then purged.
- **Session cookies**: the session cookie (`sid`) is HttpOnly, server-owned, and expires with the session; we do not store tokens in browser localStorage or sessionStorage.
- **Deletion requests**: processed per §7.

## 6. Sharing and disclosure

- **With the connected business**: message content, contact identifiers, and lead data you send are shared with the organization whose Meta assets are connected — they are the controller for that data.
- **With Meta Platforms, Inc.**: we interact with Meta's Graph/Cloud APIs under the terms of the connected business's authorization; Meta's own data handling is governed by [Meta's privacy policies and business terms — LINK].
- **Sub-processors**: [LIST: hosting provider, email delivery, etc. — COUNSEL TO COMPLETE.]
- We do **not sell** personal data, and we do not use your message content for advertising profiling.

## 7. Your rights

Depending on your jurisdiction (GDPR/UK GDPR, CCPA/CPRA, and others), you may have the rights to:

- **Access** the personal data we hold about you.
- **Erasure / deletion** of your data.
- **Rectification** of inaccurate data.
- **Restriction / objection** to processing, and data **portability**.
- **Withdraw consent** where processing is consent-based (e.g. unsubscribe from messaging).

**How to exercise these rights:**

1. **Meta data-deletion callback**: if you have connected or interacted via a Meta app, you can request deletion through Meta's apps/permissions settings; Meta notifies us via our data-deletion callback endpoint and we process the erasure for the identified user. [CONFIRM ENDPOINT IS LIVE AND DOCUMENTED BEFORE PUBLICATION — `app/api/meta/data-deletion/route.ts`, see docs/12-golive-operations.md §3.]
2. **Direct request**: email [PRIVACY CONTACT EMAIL] with the identifier associated with your data (phone number for WhatsApp, or the PSID/user reference). We respond within [STATUTORY PERIOD — e.g. 30 days].
3. For data held by a **business customer** of this product, you may also contact that business directly; we will assist them on request.

We do not discriminate for exercising your rights. [COUNSEL TO ADD JURISDICTION-SPECIFIC REDRESS, e.g. EU supervisory authority, CCPA "do not sell/share" notice.]

## 8. International transfers

[PLACEHOLDER — COUNSEL TO COMPLETE.] Where personal data is transferred outside your region (e.g. from EEA/UK users to infrastructure in [REGION]), we rely on [Standard Contractual Clauses / UK IDTA / adequacy / DPF certification — CONFIRM]. [DESCRIBE hosting regions and any sub-processor locations.]

## 9. Security

- Server-side token storage: Meta access tokens are stored encrypted server-side only and never exposed to browsers or client components.
- No browser token storage: no JWTs, no refresh tokens, no tokens in localStorage/sessionStorage.
- Webhook ingestion verifies Meta signatures (HMAC-SHA256) before processing.
- Access to personal data is restricted by role-based access control and per-company scoping enforced server-side.

## 10. Children

The product is not intended for children under [AGE — e.g. 16]. [COUNSEL TO CONFIRM per target markets.]

## 11. Changes

We may update this policy; the effective date above reflects the latest revision. Material changes will be [NOTIFIED HOW].

## 12. Contact

- Privacy questions: [PRIVACY CONTACT EMAIL]
- Data protection officer (if required): [DPO CONTACT / "we are not required to appoint a DPO — CONFIRM"]
- EU/UK representative (if required): [REPRESENTATIVE — CONFIRM]

---

## Implementation notes for the frontend team (remove before publishing)

1. Serve this content at `app/privacy-policy/page.tsx` as a **public** route (top-level under `app/`, not under `app/(app)/` which calls `requireUser()`).
2. The URL must be HTTPS on the **domain-verified** Meta business domain and must be entered verbatim in the App Dashboard "Privacy Policy URL" field before App Review submission.
3. Resolve every `[BRACKETED PLACEHOLDER]` — Meta reviewers check that the policy is substantive and matches actual data practices; placeholder text is a rejection cause.
4. Cross-check §2 against the actual webhook payload handling in `workshop/api/meta_webhooks.py` and `crm_meta.py` before finalizing — if new data categories are added to the product, this policy must be updated in the same change.
5. The data-deletion callback described in §7 must exist (`app/api/meta/data-deletion/route.ts`) and be functional before the policy cites it.