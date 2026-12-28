import { PageHeader } from '@/components/meta/page-header'
import { TemplatesClient } from '@/components/meta/templates-client'
import { requireRole } from '@/lib/auth/session'

export const metadata = { title: 'Templates' }

export default async function MetaTemplatesPage() {
  await requireRole(['Meta Manager'])
  return (
    <main className="px-4 py-4 sm:px-6 sm:py-6">
      <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-4">
        <PageHeader eyebrow="MetaHub" title="Templates" description="Browse approved WhatsApp message templates for the connected business account." />
        <TemplatesClient />
      </div>
    </main>
  )
}