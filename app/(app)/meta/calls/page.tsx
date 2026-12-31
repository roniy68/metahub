import { PageHeader } from '@/components/meta/page-header'
import { CallsView } from '@/components/meta/calls-view'
import { requireRole } from '@/lib/auth/session'

export const metadata = { title: 'Calls' }

export default async function MetaCallsPage() {
  // Matches the roles used by the leads/calls BFF routes (calls list is read-only for analysts).
  await requireRole(['Meta Manager', 'Meta Agent', 'Meta Analyst'])

  return (
    <main className="px-4 py-4 sm:px-6 sm:py-6">
      <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-4">
        <PageHeader eyebrow="MetaHub" title="Calls" description="Call log for connected Meta voice channels and VoIP/SIP origination. Filter by direction and status, open a row for call detail, attach notes, and play a recording when the channel exposes one." />
        <CallsView />
      </div>
    </main>
  )
}