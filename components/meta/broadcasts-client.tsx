'use client'

import { useCallback, useEffect, useState } from 'react'
import { Megaphone, RefreshCw } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { getApiErrorMessage } from '@/lib/api/client'
import { metaApi } from '@/lib/meta/client'
import type { MetaBroadcast } from '@/lib/types'

type Draft = { id?: string; name: string; channel: string; audienceTag: string; templateName: string; languageCode: string; message: string; status: string; confirm: boolean; reason: string }
const empty: Draft = { name: '', channel: '', audienceTag: '', templateName: '', languageCode: 'en_US', message: '', status: 'Draft', confirm: false, reason: '' }

export function BroadcastsClient() {
  const [draft, setDraft] = useState<Draft>(empty)
  const [status, setStatus] = useState('')
  const [items, setItems] = useState<MetaBroadcast[]>([])
  const [loading, setLoading] = useState(false)

  const load = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true)
    try { const res = await metaApi.broadcasts({ page: 1, page_size: 50 }); setItems(res.data ?? []) }
    catch (err) { setStatus(getApiErrorMessage(err)) }
    finally { if (showLoading) setLoading(false) }
  }, [])
  useEffect(() => {
    let active = true
    metaApi.broadcasts({ page: 1, page_size: 50 }).then((res) => { if (active) setItems(res.data ?? []) }).catch((err) => { if (active) setStatus(getApiErrorMessage(err)) })
    return () => { active = false }
  }, [])

  async function save() {
    try {
      await metaApi.saveBroadcast(draft as unknown as Record<string, unknown>)
      setStatus('Broadcast saved. Delivery worker is next; queueing requires confirmation.')
      setDraft(empty); await load()
    } catch (err) { setStatus(getApiErrorMessage(err)) }
  }

  async function dispatch(dryRun: boolean) {
    if (!draft.id) { setStatus('Save/select a broadcast first.'); return }
    try {
      const res = await metaApi.dispatchBroadcast({ id: draft.id, company: undefined, confirm: !dryRun, dryRun, reason: draft.reason || (dryRun ? 'Dry run' : 'Dispatch requested') })
      setStatus(`${dryRun ? 'Dry run' : 'Dispatch scaffold'}: audience ${res.audienceCount}. ${res.note}`)
      await load()
    } catch (err) { setStatus(getApiErrorMessage(err)) }
  }

  return (
    <div className="grid gap-4 xl:grid-cols-[420px_minmax(0,1fr)]">
      <Card><CardHeader><CardTitle>Broadcast</CardTitle><CardDescription>Safe MVP: store drafts/audience/template config. Queue/send requires confirmation; actual delivery worker is next.</CardDescription></CardHeader>
        <CardContent className="space-y-3">
          <Input placeholder="Broadcast name" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
          <Input placeholder="Channel ID (CW Meta Channel)" value={draft.channel} onChange={(e) => setDraft({ ...draft, channel: e.target.value })} />
          <Input placeholder="Audience tag" value={draft.audienceTag} onChange={(e) => setDraft({ ...draft, audienceTag: e.target.value })} />
          <Input placeholder="Template name (WhatsApp)" value={draft.templateName} onChange={(e) => setDraft({ ...draft, templateName: e.target.value })} />
          <Input placeholder="Language code" value={draft.languageCode} onChange={(e) => setDraft({ ...draft, languageCode: e.target.value })} />
          <Input placeholder="Message (where allowed)" value={draft.message} onChange={(e) => setDraft({ ...draft, message: e.target.value })} />
          <select className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm" value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value })}>
            <option>Draft</option><option>Queued</option><option>Sending</option><option>Sent</option><option>Failed</option>
          </select>
          <Input placeholder="Reason for queue/send (audit)" value={draft.reason} onChange={(e) => setDraft({ ...draft, reason: e.target.value })} />
          <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={draft.confirm} onChange={(e) => setDraft({ ...draft, confirm: e.target.checked })} />I confirm queue/send state change</label>
          <div className="flex flex-wrap gap-2"><Button onClick={() => void save()} disabled={!draft.name.trim() || !draft.channel.trim()}><Megaphone className="size-4" />Save broadcast</Button><Button variant="outline" onClick={() => void dispatch(true)} disabled={!draft.id}>Dry run</Button><Button variant="secondary" onClick={() => void dispatch(false)} disabled={!draft.id || !draft.confirm}>Dispatch scaffold</Button><Button variant="outline" onClick={() => setDraft(empty)}>New</Button></div>
          <p className="text-[11px] text-slate-500">Dry run resolves audience safely. &quot;Dispatch scaffold&quot; does not send external messages yet; it records an audited plan and keeps status queued.</p>
          {status ? <p className="text-xs text-slate-500">{status}</p> : null}
        </CardContent></Card>
      <Card><CardHeader className="flex flex-row items-start justify-between gap-3"><div><CardTitle>Broadcasts</CardTitle><CardDescription>Drafts and delivery records.</CardDescription></div><Button variant="outline" size="sm" onClick={() => void load()} disabled={loading}><RefreshCw className="size-4" />Refresh</Button></CardHeader>
        <CardContent className="space-y-2">
          {!items.length ? <p className="text-sm text-slate-500">No broadcasts yet.</p> : items.map((item) => (
            <button key={item.id} className="w-full rounded-lg border border-slate-200 p-3 text-left hover:bg-slate-50" onClick={() => setDraft({ id: item.id, name: item.name, channel: item.channel, audienceTag: item.audienceTag || '', templateName: item.templateName || '', languageCode: item.languageCode || 'en_US', message: item.message || '', status: item.status || 'Draft', confirm: false, reason: '' })}>
              <div className="flex items-center justify-between gap-2"><p className="font-medium text-slate-900">{item.name}</p><Badge variant="outline">{item.status || 'Draft'}</Badge></div>
              <p className="mt-1 text-xs text-slate-500">{[item.channel, item.audienceTag && `tag: ${item.audienceTag}`, item.templateName && `template: ${item.templateName}`].filter(Boolean).join(' · ')}</p>
            </button>
          ))}
        </CardContent></Card>
    </div>
  )
}
