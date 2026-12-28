import type { ReactNode } from 'react'

/**
 * Swappable Terms of Service CONTENT.
 *
 * Source of truth for the public route `app/terms/page.tsx`. Meta App Review
 * requires a publicly reachable Terms of Service URL alongside the Privacy
 * Policy (`docs/15-app-review-submission.md` §1) before Advanced Access
 * permissions can be requested. Legal review replaces the
 * [BRACKETED PLACEHOLDER] strings in this module only — the route, layout, and
 * DRAFT banner live in the page file and must not be touched for content edits.
 *
 * RULES:
 *  - Do not submit for Meta App Review while any `[PLACEHOLDER]` remains.
 *  - Keep the DRAFT banner in app/terms/page.tsx until legal signs off.
 */

export type TermsSection = {
  id: string
  title: string
  body: ReactNode
}

export const termsDocTitle = 'Terms of Service for [PRODUCT NAME]'

export const termsEffectiveDate = '[DATE]'

export const termsOperator = '[LEGAL ENTITY NAME], [REGISTERED ADDRESS], [COUNTRY]'

export const termsContact = '[SUPPORT EMAIL] · [SUPPORT URL]'

export const termsIntro =
  'These terms govern your use of [PRODUCT NAME] ("the product"), a business dashboard that connects to Meta platforms (Facebook, Instagram, WhatsApp, Messenger) to manage messaging, lead ads, ads, and catalogs. By using the product you agree to these terms.'

const p = 'text-sm leading-7 text-slate-600'
const list = 'list-disc space-y-1.5 pl-5 text-sm leading-7 text-slate-600 marker:text-slate-400'

export const termsSections: TermsSection[] = [
  {
    id: 'acceptance',
    title: '1. Acceptance of terms',
    body: (
      <p className={p}>
        By creating an account, connecting a Meta business asset, or otherwise using the product, you agree to
        these terms and to the <a href="/privacy-policy" className="font-medium text-indigo-600 underline underline-offset-4 hover:text-indigo-500">privacy policy</a>. If you use the product on behalf of an organization, you represent that you are authorized to bind that organization to these terms.
      </p>
    ),
  },
  {
    id: 'service',
    title: '2. The service',
    body: (
      <div className="space-y-3">
        <p className={p}>The product provides, at the operator&apos;s discretion:</p>
        <ul className={list}>
          <li>Connection of Meta business assets (Pages, WhatsApp Business accounts, ad accounts, catalogs) via OAuth or system-user credentials;</li>
          <li>Inbox management for messages arriving over connected channels;</li>
          <li>Lead-form capture and management for Meta lead ads;</li>
          <li>Ads and catalog management tooling;</li>
          <li>Automation, call, and analytics features described in the product UI.</li>
        </ul>
        <p className={p}>
          Features may change, and some features require an approved Meta app, business verification, or a paid plan. We may modify or discontinue features with or without notice where technically necessary to operate the service or to comply with platform requirements.
        </p>
      </div>
    ),
  },
  {
    id: 'accounts',
    title: '3. Accounts and security',
    body: (
      <ul className={list}>
        <li>You are responsible for keeping your credentials confidential and for all activity under your account.</li>
        <li>Sessions use a secure, HTTP-only cookie issued by our ERP backend; we do not issue long-lived tokens to your browser.</li>
        <li>Notify us promptly at [SUPPORT EMAIL] if you believe your account or a connected credential has been compromised.</li>
        <li>[COUNSEL TO CONFIRM: account suspension criteria and appeal process.]</li>
      </ul>
    ),
  },
  {
    id: 'acceptable-use',
    title: '4. Acceptable use',
    body: (
      <div className="space-y-3">
        <p className={p}>You agree not to:</p>
        <ul className={list}>
          <li>Use the product in violation of Meta&apos;s Platform Terms, Community Standards, Business Terms, or WhatsApp Business Messaging Policy;</li>
          <li>Send unsolicited bulk messages or messages to users who have not opted in, where applicable law prohibits it;</li>
          <li>Scrape, reverse engineer, or overload the service;</li>
          <li>Upload malicious code or attempt to access data belonging to other tenants.</li>
        </ul>
        <p className={p}>
          We may suspend or terminate access that violates these terms or platform policies, and we may disclose information to platform providers where required to protect the service or comply with law.
        </p>
      </div>
    ),
  },
  {
    id: 'billing',
    title: '5. Plans, billing, and taxes',
    body: (
      <p className={p}>
        [COUNSEL TO CONFIRM: pricing, billing cycle, renewal, refunds, and applicable taxes. Where paid plans are offered, billing is processed by our payment provider (Stripe); card details are never stored by the product. Usage limits and overage rules are documented at [BILLING DOCS URL].]
      </p>
    ),
  },
  {
    id: 'data',
    title: '6. Your data and Meta platform data',
    body: (
      <div className="space-y-3">
        <p className={p}>
          Our handling of personal data is described in the <a href="/privacy-policy" className="font-medium text-indigo-600 underline underline-offset-4 hover:text-indigo-500">privacy policy</a>. Data subjects may request erasure via the public <a href="/data-deletion" className="font-medium text-indigo-600 underline underline-offset-4 hover:text-indigo-500">data-deletion page</a>.
        </p>
        <p className={p}>
          Connecting a Meta asset authorizes the product to access that asset&apos;s data on your behalf under the permissions you approve. Your use of Meta platform data remains subject to Meta&apos;s terms; disconnecting an asset stops new data collection, and deletion requests are honored per the privacy policy and retention schedule.
        </p>
      </div>
    ),
  },
  {
    id: 'termination',
    title: '7. Termination',
    body: (
      <p className={p}>
        You may stop using the product at any time and may request account and data deletion via the public data-deletion page. We may suspend or terminate access for material breach, non-payment, or where required by law or a platform provider. Upon termination, [COUNSEL TO CONFIRM: data export window and post-termination access rules].
      </p>
    ),
  },
  {
    id: 'warranty-liability',
    title: '8. Disclaimers and limitation of liability',
    body: (
      <p className={p}>
        The product is provided &quot;as is&quot; to the maximum extent permitted by law. We do not warrant that it will be uninterrupted, error-free, or that Meta platform behavior will remain unchanged. [COUNSEL TO CONFIRM: limitation of liability, indemnity, and governing law/jurisdiction clauses — these must be drafted by qualified counsel for the target markets.]
      </p>
    ),
  },
  {
    id: 'changes-contact',
    title: '9. Changes to these terms',
    body: (
      <ul className={list}>
        <li>We may update these terms; the effective date above reflects the latest revision. Material changes will be [NOTIFIED HOW].</li>
        <li>Continued use after changes take effect constitutes acceptance.</li>
        <li>Questions: [SUPPORT EMAIL] · [SUPPORT URL]</li>
      </ul>
    ),
  },
]