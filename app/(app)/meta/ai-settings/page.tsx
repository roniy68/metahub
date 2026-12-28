import { PageHeader } from '@/components/meta/page-header'
import { AISettingsClient } from '@/components/meta/ai-settings-client'
import { requireRole } from '@/lib/auth/session'

export const metadata = { title: 'AI Settings' }

export default async function MetaAISettingsPage() {
  await requireRole(['Meta Manager'])
  return (
    <main className="px-4 py-4 sm:px-6 sm:py-6">
      <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-4">
        <PageHeader eyebrow="MetaHub" title="AI Settings" description="Configure the AI reply engine for this company: provider, model, tone, and human-handoff escalation keywords." />
        <AISettingsClient />
      </div>
    </main>
  )
}