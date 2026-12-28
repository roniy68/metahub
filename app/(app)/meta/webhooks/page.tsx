import { PageHeader } from '@/components/meta/page-header'
import { WebhooksClient } from '@/components/meta/webhooks-client'
import { requireRole } from '@/lib/auth/session'

export const metadata = { title: 'Webhooks' }

export default async function MetaWebhooksPage() {
  // Webhook event + replay BFF routes are manager-only; keep the nav and page aligned.
  await requireRole(['Meta Manager'])
  return <main className="px-4 py-4 sm:px-6 sm:py-6"><div className="mx-auto flex w-full max-w-[1600px] flex-col gap-4"><PageHeader eyebrow="MetaHub" title="Webhook events" description="Inspect and replay signed Meta webhook deliveries." /><WebhooksClient /></div></main>
}