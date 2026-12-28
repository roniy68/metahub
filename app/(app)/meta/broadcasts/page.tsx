import { PageHeader } from '@/components/meta/page-header'
import { BroadcastsClient } from '@/components/meta/broadcasts-client'
import { requireRole } from '@/lib/auth/session'

export const metadata = { title: 'Broadcasts' }
export default async function MetaBroadcastsPage() {
  await requireRole(['Meta Manager'])
  return <main className="px-4 py-4 sm:px-6 sm:py-6"><div className="mx-auto flex w-full max-w-[1600px] flex-col gap-4"><PageHeader eyebrow="MetaHub" title="Broadcasts" description="Planned audience messaging for WhatsApp templates and compliant outbound sends." /><BroadcastsClient /></div></main>
}
