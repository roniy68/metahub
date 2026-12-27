import { BroadcastsClient } from '@/components/meta/broadcasts-client'
import { requireRole } from '@/lib/auth/session'

export const metadata = { title: 'Broadcasts' }
export default async function MetaBroadcastsPage() {
  await requireRole(['Meta Manager'])
  return <main className="px-4 py-4 sm:px-6 sm:py-6"><div className="mx-auto flex w-full max-w-[1600px] flex-col gap-4"><div><p className="text-[11px] font-bold uppercase tracking-[0.14em] text-indigo-600">MetaHub</p><h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-950">Broadcasts</h1><p className="mt-1 text-sm text-slate-500">Planned audience messaging for WhatsApp templates and compliant outbound sends.</p></div><BroadcastsClient /></div></main>
}
