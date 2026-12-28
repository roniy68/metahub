import { PageHeader } from '@/components/meta/page-header'
import { GoliveControl } from '@/components/meta/golive-control'
import { requireRole } from '@/lib/auth/session'

export const metadata = { title: 'Go-Live Control' }

export default async function MetaGolivePage() {
  // Go-Live actions touch Meta app credentials and Graph subscriptions: Meta Manager only.
  await requireRole(['Meta Manager'])

  return (
    <main className="px-4 py-4 sm:px-6 sm:py-6">
      <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-4">
        <PageHeader eyebrow="MetaHub" title="Go-Live Control" description="Production readiness checklist, webhook subscription, WhatsApp number and template verification, and the System User token." />
        <GoliveControl />
      </div>
    </main>
  )
}