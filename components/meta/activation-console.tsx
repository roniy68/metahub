'use client'

import { useCallback, useRef, useState } from 'react'
import { AlertCircle, CheckCircle2, Circle, Loader2, Play, Rocket } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { metaApi } from '@/lib/meta/client'

export type ActivationStepStatus = 'idle' | 'running' | 'done' | 'error' | 'skipped'
export type ActivationStep = { id: string; label: string; hint: string; status: ActivationStepStatus; detail?: string }

const INITIAL_STEPS: ActivationStep[] = [
  { id: 'discover', label: 'Discover assets', hint: 'Asks Meta which pages, WhatsApp numbers, ad accounts, and catalogs the saved credentials can see.', status: 'idle' },
  { id: 'import', label: 'Import & save channels', hint: 'Creates a channel row per discovered asset so inbox, leads, and publishing can use them.', status: 'idle' },
  { id: 'subscribe', label: 'Subscribe webhooks', hint: 'Registers each channel for Meta webhook delivery so messages and leads arrive in realtime.', status: 'idle' },
  { id: 'sync', label: 'Sync history', hint: 'Backfills recent conversations and posts so the inbox is populated immediately.', status: 'idle' },
]

function errText(error: unknown) { return error instanceof Error ? error.message : 'Request failed' }

/**
 * “Save & start” orchestration: after credentials are saved this runs the whole
 * activation chain and reports every step on screen. Step status updates fire as
 * each stage completes, so the user watches the work happen instead of guessing.
 */
export function useActivation(company: string, onFinished?: () => void) {
  const [steps, setSteps] = useState<ActivationStep[]>(INITIAL_STEPS)
  const [running, setRunning] = useState(false)
  const cancelledRef = useRef(false)

  const patch = useCallback((id: string, next: Partial<ActivationStep>) => {
    setSteps((prev) => prev.map((step) => (step.id === id ? { ...step, ...next } : step)))
  }, [])

  const start = useCallback(async () => {
    if (running) return
    if (!company) { patch('discover', { status: 'error', detail: 'Select a company first — activation is per company.' }); return }
    setRunning(true); cancelledRef.current = false
    setSteps(INITIAL_STEPS.map((step) => ({ ...step, status: 'idle', detail: undefined })))

    let assetIds: string[] = []
    let channels: Array<{ id: string; type: string }> = []

    // 1. Discover
    patch('discover', { status: 'running' })
    try {
      const found = await metaApi.availableAssets(company)
      assetIds = (found.assets ?? []).map((asset) => asset.id).filter(Boolean)
      patch('discover', { status: 'done', detail: assetIds.length ? `Found ${assetIds.length} assets.` : 'No assets visible to the saved credentials yet — register any missing ones manually below.' })
    } catch (e) { patch('discover', { status: 'error', detail: errText(e) }); setRunning(false); return }
    if (cancelledRef.current) { setRunning(false); return }

    // 2. Import discovered assets
    patch('import', { status: 'running' })
    try {
      if (assetIds.length) {
        await metaApi.importAssets({ company, asset_ids: assetIds })
        patch('import', { status: 'done', detail: `Imported ${assetIds.length} assets.` })
      } else {
        patch('import', { status: 'skipped', detail: 'Nothing to import — discovery found no assets.' })
      }
    } catch (e) { patch('import', { status: 'error', detail: errText(e) }); setRunning(false); return }
    if (cancelledRef.current) { setRunning(false); return }

    // 3. Subscribe every channel for this company
    patch('subscribe', { status: 'running' })
    try {
      const status = await metaApi.status(company)
      channels = (status.channels ?? []).filter((channel) => channel.company === company).map((channel) => ({ id: channel.id, type: channel.type }))
      let subscribed = 0
      for (const channel of channels) {
        try { await metaApi.subscribeChannel({ channel: channel.id }); subscribed += 1 } catch { /* one channel failing must not stop the rest */ }
      }
      patch('subscribe', { status: 'done', detail: channels.length ? `Subscribed ${subscribed} of ${channels.length} channels.` : 'No channels to subscribe yet.' })
    } catch (e) { patch('subscribe', { status: 'error', detail: errText(e) }); setRunning(false); return }
    if (cancelledRef.current) { setRunning(false); return }

    // 4. Backfill history per channel
    patch('sync', { status: 'running' })
    try {
      let imported = 0
      for (const channel of channels) {
        try {
          const result = await metaApi.syncHistory({ channel: channel.id, kind: channel.type === 'WhatsApp Business Account' ? 'chats' : 'posts', limit: 25 })
          imported += result?.imported ?? 0
        } catch { /* best-effort backfill */ }
      }
      patch('sync', { status: 'done', detail: channels.length ? `History sync complete — ${imported} rows imported.` : 'No channels to backfill.' })
    } catch (e) { patch('sync', { status: 'error', detail: errText(e) }) }

    setRunning(false)
    onFinished?.()
  }, [company, running, patch, onFinished])

  return { steps, running, start }
}

/** On-screen progress for the activation chain — this is the “show me what it's doing” surface. */
export function ActivationPanel({ company, activation }: {
  company: string
  activation: ReturnType<typeof useActivation>
}) {
  const { steps, running, start } = activation
  const doneCount = steps.filter((step) => step.status === 'done' || step.status === 'skipped').length
  const failed = steps.some((step) => step.status === 'error')

  return (
    <div className="rounded-xl border border-slate-200/70 bg-white/70 px-4 py-3 shadow-sm backdrop-blur-xl">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Rocket className="size-4 text-indigo-600" /> Save & start features
          </p>
          <p className="text-xs text-slate-500">Runs discovery, channel import, webhook subscription, and history backfill for {company || 'the selected company'} — watch each step complete below.</p>
        </div>
        <Badge variant="outline">{doneCount}/{steps.length} steps</Badge>
        <Button size="sm" onClick={() => void start()} disabled={running || !company}>
          {running ? <Loader2 className="size-4 animate-spin" /> : <Play className="size-4" />}
          {running ? 'Starting…' : 'Start features now'}
        </Button>
      </div>
      {failed ? <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-200"><div className="h-full w-full rounded-full bg-gradient-to-r from-rose-400 to-rose-500" /></div>
        : <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-200"><div className="h-full rounded-full bg-gradient-to-r from-[#0084ff] to-[#7855ff] transition-all" style={{ width: `${(doneCount / steps.length) * 100}%` }} /></div>}
      <ul className="mt-3 space-y-1.5">
        {steps.map((step) => (
          <li key={step.id} className="flex items-start gap-2 rounded-lg border border-slate-100 bg-white px-3 py-2">
            <StepIcon status={step.status} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-slate-800">{step.label}</p>
              <p className="text-xs text-slate-500">{step.detail || step.hint}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}

function StepIcon({ status }: { status: ActivationStepStatus }) {
  if (status === 'running') return <Loader2 className="mt-0.5 size-4 shrink-0 animate-spin text-indigo-600" />
  if (status === 'done') return <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
  if (status === 'skipped') return <Circle className="mt-0.5 size-4 shrink-0 text-slate-300" />
  if (status === 'error') return <AlertCircle className="mt-0.5 size-4 shrink-0 text-rose-600" />
  return <Circle className="mt-0.5 size-4 shrink-0 text-slate-300" />
}