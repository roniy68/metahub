import { PageHeader } from '@/components/meta/page-header'
import { BillingClient } from '@/components/meta/billing-client'
import { requireRole } from '@/lib/auth/session'

export const metadata = { title: 'Billing' }

export default async function MetaBillingPage() {
  // Stripe keys live in Frappe site config; only Meta Managers see plan/usage/billing actions.
  await requireRole(['Meta Manager'])

  return (
    <main className="px-4 py-4 sm:px-6 sm:py-6">
      <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-4">
        <PageHeader eyebrow="MetaHub" title="Billing" description="Subscription plan and metered usage for this company. Stripe checkout and the customer portal open in a new tab." />
        <BillingClient />
      </div>
    </main>
  )
}