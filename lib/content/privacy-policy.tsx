import type { ReactNode } from 'react'

/**
 * Swappable privacy policy CONTENT.
 *
 * Source of truth for the public route `app/privacy-policy/page.tsx`, derived
 * from `docs/13-privacy-policy-draft.md`. Legal review replaces the
 * [BRACKETED PLACEHOLDER] strings in this module only — the route, layout, and
 * DRAFT banner live in the page file and must not be touched for content edits.
 *
 * RULES:
 *  - Do not submit for Meta App Review while any `[PLACEHOLDER]` remains.
 *  - Keep the DRAFT banner in app/privacy-policy/page.tsx until legal signs off.
 */

export type PrivacyPolicySection = {
  id: string
  title: string
  body: ReactNode
}

export const privacyPolicyDocTitle = 'Privacy Policy for [PRODUCT NAME]'

export const privacyPolicyEffectiveDate = '[DATE]'

export const privacyPolicyController = '[LEGAL ENTITY NAME], [REGISTERED ADDRESS], [COUNTRY]'

export const privacyPolicyContact = '[PRIVACY CONTACT EMAIL] · [SUPPORT URL]'

export const privacyPolicyIntro =
  'This policy describes how [PRODUCT NAME] ("we", "the product") collects, uses, and protects personal data when you interact with us through messaging channels, lead forms, or social platforms connected via Meta (Facebook, Instagram, WhatsApp, Messenger).'

const p = 'text-sm leading-7 text-slate-600'
const strong = 'font-semibold text-slate-800'
const list = 'list-disc space-y-1.5 pl-5 text-sm leading-7 text-slate-600 marker:text-slate-400'

export const privacyPolicySections: PrivacyPolicySection[] = [
  {
    id: 'who-we-are',
    title: '1. Who we are and the data we process',
    body: (
      <div className="space-y-3">
        <p className={p}>
          We operate [PRODUCT NAME], a business dashboard that lets organizations manage their own Meta
          business assets: responding to customer messages, receiving lead-form submissions, and managing
          ads and catalogues. In this role:
        </p>
        <ul className={list}>
          <li>
            For <strong className={strong}>message content and lead submissions you send us</strong>, the
            organization you are contacting is the controller of your personal data, and we act as their{' '}
            <strong className={strong}>processor</strong> on their behalf.
          </li>
          <li>
            For <strong className={strong}>operational data about our own customers and website visitors</strong>,
            we act as the <strong className={strong}>controller</strong>.
          </li>
        </ul>
        <p className={p}>
          Where you are a customer of a business using this product, your rights requests should in the first
          instance be directed to that business; we will assist them in fulfilling them.
        </p>
      </div>
    ),
  },
  {
    id: 'data-categories',
    title: '2. Data categories we collect via the Meta integration',
    body: (
      <div className="space-y-3">
        <div className="overflow-x-auto rounded-lg border border-slate-200">
          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50">
                <th className="px-3 py-2 font-semibold text-slate-800">Category</th>
                <th className="px-3 py-2 font-semibold text-slate-800">Examples</th>
                <th className="px-3 py-2 font-semibold text-slate-800">Source</th>
              </tr>
            </thead>
            <tbody className="align-top">
              <tr className="border-b border-slate-100">
                <td className="px-3 py-2 font-medium text-slate-800">Message content</td>
                <td className="px-3 py-2 text-slate-600">
                  Text of messages you send over WhatsApp, Messenger, or Instagram Direct Messages;
                  delivery/read status metadata
                </td>
                <td className="px-3 py-2 text-slate-600">
                  Meta Cloud API / Graph webhooks delivered to our ingestion endpoint
                </td>
              </tr>
              <tr className="border-b border-slate-100">
                <td className="px-3 py-2 font-medium text-slate-800">Lead ads data</td>
                <td className="px-3 py-2 text-slate-600">
                  Form fields you submit in a lead generation form (e.g. name, phone, email, answers to form
                  questions)
                </td>
                <td className="px-3 py-2 text-slate-600">Meta leadgen webhook events</td>
              </tr>
              <tr className="border-b border-slate-100">
                <td className="px-3 py-2 font-medium text-slate-800">Contact identifiers</td>
                <td className="px-3 py-2 text-slate-600">
                  Messenger/Instagram PSID (Page-scoped ID), WhatsApp phone number, Instagram Business ID,
                  Facebook Page ID
                </td>
                <td className="px-3 py-2 text-slate-600">
                  Meta webhook payloads and OAuth-authorized asset data
                </td>
              </tr>
              <tr className="border-b border-slate-100">
                <td className="px-3 py-2 font-medium text-slate-800">Ad campaign metadata</td>
                <td className="px-3 py-2 text-slate-600">
                  Campaign, ad set, and ad performance metrics for the ad accounts a business connects
                </td>
                <td className="px-3 py-2 text-slate-600">
                  Meta Marketing API, using tokens the business owner authorized
                </td>
              </tr>
              <tr className="border-b border-slate-100">
                <td className="px-3 py-2 font-medium text-slate-800">Business asset metadata</td>
                <td className="px-3 py-2 text-slate-600">
                  Connected Facebook Pages, WhatsApp Business Accounts, Instagram accounts, catalogues
                </td>
                <td className="px-3 py-2 text-slate-600">OAuth authorization performed by the business owner</td>
              </tr>
              <tr>
                <td className="px-3 py-2 font-medium text-slate-800">Account data (our customers)</td>
                <td className="px-3 py-2 text-slate-600">
                  Name, work email, role, session cookie (<code className="text-[0.8rem]">sid</code>, HttpOnly,
                  server-owned)
                </td>
                <td className="px-3 py-2 text-slate-600">Our own login system</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className={p}>
          We do <strong className={strong}>not</strong> collect: payment card data, government identifiers, or
          special-category data (health, religion, etc.) through the Meta integration. [ADJUST IF THE
          PRODUCT&apos;S SCOPE CHANGES.]
        </p>
      </div>
    ),
  },
  {
    id: 'purposes',
    title: '3. Purposes of processing',
    body: (
      <ul className={list}>
        <li>
          <strong className={strong}>Providing the service</strong>: routing your messages to the business
          dashboard, storing conversation history for the connected business, delivering automated replies the
          business configured.
        </li>
        <li>
          <strong className={strong}>Lead management</strong>: storing lead-form submissions so the connected
          business can follow up.
        </li>
        <li>
          <strong className={strong}>Analytics and reporting</strong>: aggregating message and campaign metrics
          shown to the connected business.
        </li>
        <li>
          <strong className={strong}>Security and abuse prevention</strong>: rate limiting, webhook signature
          verification, deduplication of events.
        </li>
        <li>
          <strong className={strong}>Legal compliance</strong>: retaining records where required by law.
        </li>
      </ul>
    ),
  },
  {
    id: 'legal-basis',
    title: '4. Legal basis (framing — confirm with counsel per jurisdiction)',
    body: (
      <ul className={list}>
        <li>
          <strong className={strong}>Contract / performance of a service</strong>: processing necessary to
          deliver messaging and lead features to the connected business and its customers.
        </li>
        <li>
          <strong className={strong}>Legitimate interests</strong>: security, abuse prevention, service
          improvement — balanced against your rights.
        </li>
        <li>
          <strong className={strong}>Consent</strong>: where required (e.g. marketing messages you have opted
          into; some jurisdictions require explicit consent for messaging). Business-initiated
          WhatsApp/Messenger messages are sent only where the user has interacted with the business or opted
          in; opt-out is honored [DESCRIBE ACTUAL OPT-OUT MECHANISM — e.g. reply STOP].
        </li>
        <li>
          <strong className={strong}>GDPR Art. 6 framing for EU/UK users</strong>: [COUNSEL TO CONFIRM
          controller/processor mapping and any Art. 9 special-category exposure from free-text messages.]
        </li>
      </ul>
    ),
  },
  {
    id: 'retention',
    title: '5. Retention',
    body: (
      <ul className={list}>
        <li>
          <strong className={strong}>Message and lead data</strong>: retained for [RETENTION PERIOD — e.g. the
          duration of the business relationship + N months], then deleted or anonymized. [COUNSEL TO SET PER
          PER-JURISDICTION RULE.]
        </li>
        <li>
          <strong className={strong}>Webhook event logs</strong>: retained [PERIOD] for debugging and replay,
          then purged.
        </li>
        <li>
          <strong className={strong}>Session cookies</strong>: the session cookie (<code className="text-[0.8rem]">sid</code>)
          is HttpOnly, server-owned, and expires with the session; we do not store tokens in browser
          localStorage or sessionStorage.
        </li>
        <li>
          <strong className={strong}>Deletion requests</strong>: processed per section 7.
        </li>
      </ul>
    ),
  },
  {
    id: 'sharing',
    title: '6. Sharing and disclosure',
    body: (
      <ul className={list}>
        <li>
          <strong className={strong}>With the connected business</strong>: message content, contact
          identifiers, and lead data you send are shared with the organization whose Meta assets are connected
          — they are the controller for that data.
        </li>
        <li>
          <strong className={strong}>With Meta Platforms, Inc.</strong>: we interact with Meta&apos;s
          Graph/Cloud APIs under the terms of the connected business&apos;s authorization; Meta&apos;s own data
          handling is governed by [Meta&apos;s privacy policies and business terms — LINK].
        </li>
        <li>
          <strong className={strong}>Sub-processors</strong>: [LIST: hosting provider, email delivery, etc. —
          COUNSEL TO COMPLETE.]
        </li>
        <li>
          We do <strong className={strong}>not sell</strong> personal data, and we do not use your message
          content for advertising profiling.
        </li>
      </ul>
    ),
  },
  {
    id: 'rights',
    title: '7. Your rights',
    body: (
      <div className="space-y-3">
        <p className={p}>
          Depending on your jurisdiction (GDPR/UK GDPR, CCPA/CPRA, and others), you may have the rights to:
        </p>
        <ul className={list}>
          <li>
            <strong className={strong}>Access</strong> the personal data we hold about you.
          </li>
          <li>
            <strong className={strong}>Erasure / deletion</strong> of your data.
          </li>
          <li>
            <strong className={strong}>Rectification</strong> of inaccurate data.
          </li>
          <li>
            <strong className={strong}>Restriction / objection</strong> to processing, and data{' '}
            <strong className={strong}>portability</strong>.
          </li>
          <li>
            <strong className={strong}>Withdraw consent</strong> where processing is consent-based (e.g.
            unsubscribe from messaging).
          </li>
        </ul>
        <p className={`${p} font-medium text-slate-800`}>How to exercise these rights:</p>
        <ol className="list-decimal space-y-1.5 pl-5 text-sm leading-7 text-slate-600 marker:text-slate-400">
          <li>
            <strong className={strong}>Meta data-deletion callback</strong>: if you have connected or
            interacted via a Meta app, you can request deletion through Meta&apos;s apps/permissions settings;
            Meta notifies us via our data-deletion callback endpoint and we process the erasure for the
            identified user. [CONFIRM ENDPOINT IS LIVE AND DOCUMENTED BEFORE PUBLICATION —{' '}
            <code className="text-[0.8rem]">app/api/meta/data-deletion/route.ts</code>, see
            docs/12-golive-operations.md §3.]
          </li>
          <li>
            <strong className={strong}>Direct request</strong>: email [PRIVACY CONTACT EMAIL] with the
            identifier associated with your data (phone number for WhatsApp, or the PSID/user reference). We
            respond within [STATUTORY PERIOD — e.g. 30 days]. You can also submit a request via our public{' '}
            <a href="/data-deletion" className="font-medium text-indigo-600 underline underline-offset-4 hover:text-indigo-500">
              data deletion request page
            </a>
            .
          </li>
          <li>
            For data held by a <strong className={strong}>business customer</strong> of this product, you may
            also contact that business directly; we will assist them on request.
          </li>
        </ol>
        <p className={p}>
          We do not discriminate for exercising your rights. [COUNSEL TO ADD JURISDICTION-SPECIFIC REDRESS,
          e.g. EU supervisory authority, CCPA &quot;do not sell/share&quot; notice.]
        </p>
      </div>
    ),
  },
  {
    id: 'international-transfers',
    title: '8. International transfers',
    body: (
      <p className={p}>
        [PLACEHOLDER — COUNSEL TO COMPLETE.] Where personal data is transferred outside your region (e.g. from
        EEA/UK users to infrastructure in [REGION]), we rely on [Standard Contractual Clauses / UK IDTA /
        adequacy / DPF certification — CONFIRM]. [DESCRIBE hosting regions and any sub-processor locations.]
      </p>
    ),
  },
  {
    id: 'security',
    title: '9. Security',
    body: (
      <ul className={list}>
        <li>
          Server-side token storage: Meta access tokens are stored encrypted server-side only and never exposed
          to browsers or client components.
        </li>
        <li>
          No browser token storage: no JWTs, no refresh tokens, no tokens in localStorage/sessionStorage.
        </li>
        <li>Webhook ingestion verifies Meta signatures (HMAC-SHA256) before processing.</li>
        <li>
          Access to personal data is restricted by role-based access control and per-company scoping enforced
          server-side.
        </li>
      </ul>
    ),
  },
  {
    id: 'children',
    title: '10. Children',
    body: (
      <p className={p}>
        The product is not intended for children under [AGE — e.g. 16]. [COUNSEL TO CONFIRM per target
        markets.]
      </p>
    ),
  },
  {
    id: 'changes',
    title: '11. Changes',
    body: (
      <p className={p}>
        We may update this policy; the effective date above reflects the latest revision. Material changes will
        be [NOTIFIED HOW].
      </p>
    ),
  },
  {
    id: 'contact',
    title: '12. Contact',
    body: (
      <ul className={list}>
        <li>Privacy questions: [PRIVACY CONTACT EMAIL]</li>
        <li>
          Data protection officer (if required): [DPO CONTACT / &quot;we are not required to appoint a DPO —
          CONFIRM&quot;]
        </li>
        <li>EU/UK representative (if required): [REPRESENTATIVE — CONFIRM]</li>
      </ul>
    ),
  },
]