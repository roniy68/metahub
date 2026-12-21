import { InboxClient } from '@/components/meta/inbox-client'

export const metadata = { title: 'Inbox' }

export default function MetaInboxPage() {
  return (
    <main className="px-4 py-4 sm:px-6 sm:py-6">
      <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-indigo-600">MetaHub</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-950">Unified inbox</h1>
          <p className="mt-1 text-sm text-slate-500">Read, reply, assign, and resolve conversations across connected Meta channels.</p>
        </div>
        <InboxClient />
      </div>
    </main>
  )
}
