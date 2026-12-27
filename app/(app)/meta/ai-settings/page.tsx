import { AISettingsClient } from '@/components/meta/ai-settings-client'
import { requireRole } from '@/lib/auth/session'

export const metadata = { title: 'AI Settings' }

export default async function MetaAISettingsPage() {
  await requireRole(['Meta Manager'])
  return (
    <main className="px-4 py-4 sm:px-6 sm:py-6">
      <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-indigo-600">MetaHub</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-950">AI Settings</h1>
          <p className="mt-1 text-sm text-slate-500">Configure the AI reply engine for this company: provider, model, tone, and human-handoff escalation keywords.</p>
        </div>
        <AISettingsClient />
      </div>
    </main>
  )
}