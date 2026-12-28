import { PageHeader } from '@/components/meta/page-header'
import { AutomationsClient } from '@/components/meta/automations-client'
import { requireRole } from '@/lib/auth/session'

export const metadata = { title: 'Automations' }

export default async function MetaAutomationsPage() {
  await requireRole(['Meta Manager'])
  return (
    <main className="px-4 py-4 sm:px-6 sm:py-6">
      <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-4">
        <PageHeader eyebrow="MetaHub" title="Automations" description="Rule-based replies, routing, and tags for Meta channels. No external flow-builder dependency." />
        <AutomationsClient />
      </div>
    </main>
  )
}
