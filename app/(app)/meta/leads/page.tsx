import { LeadsClient } from '@/components/meta/leads-client'
import { requireRole } from '@/lib/auth/session'

export const metadata = { title: 'Leads' }

export default async function MetaLeadsPage() {
  const user = await requireRole(['Meta Manager', 'Meta Agent', 'Meta Analyst'])

  return (
    <main className="px-4 py-4 sm:px-6 sm:py-6">
      <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-indigo-600">MetaHub</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-950">Leads</h1>
          <p className="mt-1 text-sm text-slate-500">
            Stage board for imported Meta lead events. Move a lead between New, Engaged, Qualified, Won, and Lost.
          </p>
        </div>
        <LeadsClient currentUserId={user.id} />
      </div>
    </main>
  )
}