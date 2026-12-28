import { CallsClient } from '@/components/meta/calls-client'
import { requireRole } from '@/lib/auth/session'

export const metadata = { title: 'Calls' }

export default async function MetaCallsPage() {
  // Matches the roles used by the leads/calls BFF routes (calls list is read-only for analysts).
  await requireRole(['Meta Manager', 'Meta Agent', 'Meta Analyst'])

  return (
    <main className="px-4 py-4 sm:px-6 sm:py-6">
      <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-indigo-600">MetaHub</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-950">Calls</h1>
          <p className="mt-1 text-sm text-slate-500">
            Call log for connected Meta voice channels. Filter by direction and status, open a row for call detail, attach notes, and play a recording when the channel exposes one.
          </p>
        </div>
        <CallsClient />
      </div>
    </main>
  )
}