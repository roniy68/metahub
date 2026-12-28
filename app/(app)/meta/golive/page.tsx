import { GoliveControl } from '@/components/meta/golive-control'
import { requireRole } from '@/lib/auth/session'

export const metadata = { title: 'Go-Live Control' }

export default async function MetaGolivePage() {
  // Go-Live actions touch Meta app credentials and Graph subscriptions: Meta Manager only.
  await requireRole(['Meta Manager'])

  return (
    <main className="px-4 py-4 sm:px-6 sm:py-6">
      <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-indigo-600">MetaHub</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-950">Go-Live Control</h1>
          <p className="mt-1 text-sm text-slate-500">
            Production readiness checklist, webhook subscription, WhatsApp number and template verification, and the System User token.
          </p>
        </div>
        <GoliveControl />
      </div>
    </main>
  )
}