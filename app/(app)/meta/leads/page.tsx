import { PageHeader } from '@/components/meta/page-header'
import { LeadsClient } from '@/components/meta/leads-client'
import { requireRole } from '@/lib/auth/session'

export const metadata = { title: 'Leads' }

export default async function MetaLeadsPage() {
  const user = await requireRole(['Meta Manager', 'Meta Agent', 'Meta Analyst'])

  return (
    <main className="px-4 py-4 sm:px-6 sm:py-6">
      <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-4">
        <PageHeader eyebrow="MetaHub" title="Leads" description="Stage board for imported Meta lead events. Move a lead between New, Engaged, Qualified, Won, and Lost." />
        <LeadsClient currentUserId={user.id} />
      </div>
    </main>
  )
}