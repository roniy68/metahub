import { PageHeader } from '@/components/meta/page-header'
import { InboxClient } from '@/components/meta/inbox-client'

export const metadata = { title: 'Inbox' }

export default function MetaInboxPage() {
  return (
    <main className="px-4 py-4 sm:px-6 sm:py-6">
      <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-4">
        <PageHeader eyebrow="MetaHub" title="Unified inbox" description="Read, reply, assign, and resolve conversations across connected Meta channels." />
        <InboxClient />
      </div>
    </main>
  )
}
