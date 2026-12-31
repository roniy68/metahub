'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Megaphone, RefreshCw, Search, Send, XCircle } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { useToaster } from '@/components/ui/toaster'
import { getApiErrorMessage } from '@/lib/api/client'
import { metaApi } from '@/lib/meta/client'
import type { MetaBroadcast, MetaChannel } from '@/lib/types'

/**
 * Broadcasts surface — ManyChat-parity composer + delivery log.
 *
 * The composer never asks for raw ERP ids: channels come from the integration
 * status payload, template names are pulled live from the selected WhatsApp
 * Business Account, and audience targeting is a tag string fed by a datalist of
 * tags already seen on broadcasts. Dispatch keeps the dry-run → confirm flow.
 */

type Draft = {
  id?: string
  name: string
  channel: string
  audienceTag: string
  templateName: string
  languageCode: string
  message: string
  scheduledAt: string
  status: string
  confirm: boolean
  reason: string
}

const emptyDraft = (): Draft => ({ name: '', channel: '', audienceTag: '', templateName: '', languageCode: 'en_US', message: '', scheduledAt: '', status: 'Draft', confirm: false, reason: '' })

const STATUS_CHIPS = ['Draft', 'Queued', 'Sending', 'Sent', 'Failed'] as const

const STATUS_TONE: Record<string, string> = {
  Draft: 'bg-slate-100 text-slate-600',
  Queued: 'bg-sky-100 text-sky-700',
  Sending: 'bg-indigo-100 text-indigo-700',
  Sent: 'bg-emerald-100 text-emerald-700',
  Failed: 'bg-rose-100 text-rose-700',
}

function StatusPill({ status }: { status: string }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${STATUS_TONE[status] ?? 'bg-slate-100 text-slate-600'}`}>
      {status || 'Draft'}
    </span>
  )
}

function channelLabel(ch?: MetaChannel): string {
  if (!ch) return ''
  return [ch.name || ch.externalId, ch.type, ch.company].filter(Boolean).join(' · ')
}

export function BroadcastsClient() {
  const toaster = useToaster()
  const [draft, setDraft] = useState<Draft>(emptyDraft)
  const [items, setItems] = useState<MetaBroadcast[]>([])
  const [channels, setChannels] = useState<MetaChannel[]>([])
  const [templateNames, setTemplateNames] = useState<string[]>([])
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [listLoading, setListLoading] = useState(true)
  const [busy, setBusy] = useState<'' | 'save' | 'dispatch'>('')
  const [error, setError] = useState('')

  // Channels for the picker; also seeds template names when a WABA is chosen.
  useEffect(() => {
    let active = true
    metaApi.status()
      .then((res) => { if (active) setChannels(res.channels ?? []) })
      .catch(() => undefined)
    return () => { active = false }
  }, [])

  const load = useCallback(async () => {
    try {
      const res = await metaApi.broadcasts({ page: 1, page_size: 50 })
      setItems(res.data ?? [])
      setError('')
    } catch (err) {
      setError(getApiErrorMessage(err))
    } finally {
      setListLoading(false)
    }
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => { void load() }, 0)
    return () => clearTimeout(timer)
  }, [load])

  // Template names follow the selected channel when it is a WhatsApp account.
  // The reset happens in selectChannel (an event handler); the effect only
  // fetches asynchronously, avoiding a synchronous setState in the effect body.
  useEffect(() => {
    let active = true
    const ch = channels.find((c) => c.id === draft.channel)
    if (!ch || ch.type !== 'WhatsApp Business Account') return
    metaApi.assetObjects({ channel: ch.id, object_type: 'message_templates', limit: 100 })
      .then((res) => {
        if (!active) return
        const names = ((res.data ?? []) as Array<Record<string, string>>).map((t) => t.name).filter((n): n is string => Boolean(n))
        setTemplateNames(names)
      })
      .catch(() => undefined)
    return () => { active = false }
  }, [channels, draft.channel])

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return items.filter((item) => {
      if (statusFilter !== 'all' && (item.status || 'Draft') !== statusFilter) return false
      if (!term) return true
      return [item.name, item.channel, item.audienceTag, item.templateName, item.message].some((field) => (field || '').toLowerCase().includes(term))
    })
  }, [items, search, statusFilter])

  const knownTags = useMemo(() => {
    const seen = new Set<string>()
    for (const item of items) if (item.audienceTag) seen.add(item.audienceTag)
    return [...seen].sort((a, b) => a.localeCompare(b))
  }, [items])

  const wabaChannels = useMemo(() => channels.filter((c) => c.type === 'WhatsApp Business Account'), [channels])

  function selectChannel(channelId: string) {
    setTemplateNames([])
    setDraft((prev) => ({ ...prev, channel: channelId, templateName: '' }))
  }

  async function save() {
    setBusy('save')
    try {
      await metaApi.saveBroadcast(draft as unknown as Record<string, unknown>)
      toaster.push({ id: 'broadcast-save', title: 'Broadcast saved', body: draft.id ? 'Changes stored.' : 'Draft created — queue or dispatch when ready.', tone: 'success', durationMs: 5_000 })
      setDraft(emptyDraft())
      await load()
    } catch (err) {
      toaster.push({ id: 'broadcast-save', title: 'Save failed', body: getApiErrorMessage(err), tone: 'error', durationMs: 8_000 })
    } finally {
      setBusy('')
    }
  }

  async function dispatch(dryRun: boolean) {
    if (!draft.id) { toaster.push({ id: 'broadcast-dispatch', title: 'Nothing selected', body: 'Save or pick a broadcast first.', tone: 'info', durationMs: 5_000 }); return }
    setBusy('dispatch')
    try {
      const res = await metaApi.dispatchBroadcast({ id: draft.id, company: undefined, confirm: !dryRun, dryRun, reason: draft.reason || (dryRun ? 'Dry run' : 'Dispatch requested') })
      if (res.delivery === 'executed') {
        const parts = [`Sent ${res.sentCount ?? 0} of ${res.audienceCount}`]
        if (res.failedCount) parts.push(`failed ${res.failedCount}`)
        if (res.lastError) parts.push(`last error: ${res.lastError}`)
        toaster.push({ id: 'broadcast-dispatch', title: dryRun ? 'Dry run complete' : 'Broadcast dispatched', body: parts.join(', '), tone: res.failedCount ? 'error' : 'success', durationMs: 8_000 })
      } else {
        toaster.push({ id: 'broadcast-dispatch', title: 'Dry run', body: `Audience: ${res.audienceCount}.${res.note ? ` ${res.note}` : ''}`, tone: 'info', durationMs: 6_000 })
      }
      await load()
    } catch (err) {
      toaster.push({ id: 'broadcast-dispatch', title: 'Dispatch failed', body: getApiErrorMessage(err), tone: 'error', durationMs: 8_000 })
    } finally {
      setBusy('')
    }
  }

  const selectedChannel = channels.find((c) => c.id === draft.channel)

  return (
    <div className="grid gap-4 xl:grid-cols-[420px_minmax(0,1fr)]">
      <Card>
        <CardHeader>
          <CardTitle>New broadcast</CardTitle>
          <CardDescription>Compose an audience send. Dry run previews the audience; dispatch sends real messages through the selected channel.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="bc-name">Broadcast name</Label>
            <Input id="bc-name" placeholder="e.g. January service reminder" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="bc-channel">Channel</Label>
            {channels.length ? (
              <select id="bc-channel" className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm shadow-xs" value={draft.channel} onChange={(e) => selectChannel(e.target.value)}>
                <option value="">Select a channel…</option>
                {channels.map((ch) => <option key={ch.id} value={ch.id}>{channelLabel(ch)}</option>)}
              </select>
            ) : (
              <p className="text-xs text-slate-500">No Meta channels connected for this company yet.</p>
            )}
            {draft.channel && !selectedChannel ? <p className="text-xs text-rose-600">Channel not found in this company.</p> : null}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="bc-tag">Audience tag</Label>
              <Input id="bc-tag" list="bc-tag-options" placeholder="Leave blank = all opted-in" value={draft.audienceTag} onChange={(e) => setDraft({ ...draft, audienceTag: e.target.value })} />
              <datalist id="bc-tag-options">{knownTags.map((tag) => <option key={tag} value={tag} />)}</datalist>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="bc-lang">Language code</Label>
              <Input id="bc-lang" value={draft.languageCode} onChange={(e) => setDraft({ ...draft, languageCode: e.target.value })} />
            </div>
          </div>
          {draft.channel && selectedChannel?.type === 'WhatsApp Business Account' ? (
            <div className="space-y-1.5">
              <Label htmlFor="bc-template">Template (WhatsApp)</Label>
              <Input id="bc-template" list="bc-template-options" placeholder={templateNames.length ? undefined : 'No approved templates loaded'} value={draft.templateName} onChange={(e) => setDraft({ ...draft, templateName: e.target.value })} />
              <datalist id="bc-template-options">{templateNames.map((name) => <option key={name} value={name} />)}</datalist>
            </div>
          ) : null}
          <div className="space-y-1.5">
            <Label htmlFor="bc-message">Message (where allowed)</Label>
            <textarea id="bc-message" className="min-h-24 w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-xs" placeholder="Free-text body for channels that allow it; WhatsApp requires an approved template outside the 24h window." value={draft.message} onChange={(e) => setDraft({ ...draft, message: e.target.value })} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="bc-schedule">Schedule (optional)</Label>
              <Input id="bc-schedule" type="datetime-local" value={draft.scheduledAt} onChange={(e) => setDraft({ ...draft, scheduledAt: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="bc-status">Status</Label>
              <select id="bc-status" className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm shadow-xs" value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value, confirm: e.target.value === 'Draft' ? draft.confirm : false })}>
                {STATUS_CHIPS.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="bc-reason">Reason (audit)</Label>
            <Input id="bc-reason" placeholder="Why this broadcast is queued/sent" value={draft.reason} onChange={(e) => setDraft({ ...draft, reason: e.target.value })} />
          </div>
          {!['Draft'].includes(draft.status) ? (
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" checked={draft.confirm} onChange={(e) => setDraft({ ...draft, confirm: e.target.checked })} />
              I confirm this leaves as a real send
            </label>
          ) : null}
          {error ? <p className="text-xs text-rose-600">{error}</p> : null}
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => void save()} disabled={!draft.name.trim() || !draft.channel.trim() || busy !== ''}>
              <Megaphone className="size-4" />{busy === 'save' ? 'Saving…' : 'Save broadcast'}
            </Button>
            <Button variant="outline" onClick={() => void dispatch(true)} disabled={!draft.id || busy !== ''}>
              <Search className="size-4" />Dry run
            </Button>
            <Button variant="secondary" onClick={() => void dispatch(false)} disabled={!draft.id || !draft.confirm || busy !== ''}>
              <Send className="size-4" />Dispatch now
            </Button>
            <Button variant="ghost" onClick={() => setDraft(emptyDraft())} disabled={busy !== ''}>
              <XCircle className="size-4" />New
            </Button>
          </div>
          {wabaChannels.length === 0 ? <p className="text-[11px] text-slate-500">No WhatsApp Business Account channels connected — broadcasts will use text-capable channels only.</p> : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle>Broadcast history</CardTitle>
            <CardDescription>{filtered.length} of {items.length} broadcasts{statusFilter !== 'all' ? ` · ${statusFilter}` : ''}.</CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={() => void load()} disabled={listLoading}>
            <RefreshCw className={`size-4 ${listLoading ? 'animate-spin' : ''}`} />Refresh
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-52 flex-1">
              <Search className="absolute left-2.5 top-2.5 size-4 text-slate-400" />
              <Input placeholder="Search broadcasts" className="pl-8" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <button type="button" onClick={() => setStatusFilter('all')} className={`rounded-full border px-3 py-1 text-xs font-medium transition ${statusFilter === 'all' ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}>All</button>
            {STATUS_CHIPS.map((s) => (
              <button key={s} type="button" onClick={() => setStatusFilter(statusFilter === s ? 'all' : s)} className={`rounded-full border px-3 py-1 text-xs font-medium transition ${statusFilter === s ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}>{s}</button>
            ))}
          </div>
          {listLoading ? (
            <div className="space-y-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-16 w-full rounded-lg" />)}</div>
          ) : !filtered.length ? (
            <p className="text-sm text-slate-500">{items.length ? 'No broadcasts match the current filter.' : 'No broadcasts yet — compose one on the left.'}</p>
          ) : (
            <div className="space-y-2">
              {filtered.map((item) => {
                const active = draft.id === item.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setDraft({ id: item.id, name: item.name, channel: item.channel, audienceTag: item.audienceTag || '', templateName: item.templateName || '', languageCode: item.languageCode || 'en_US', message: item.message || '', scheduledAt: item.scheduledAt ? item.scheduledAt.slice(0, 16) : '', status: item.status || 'Draft', confirm: false, reason: '' })}
                    className={`w-full rounded-lg border p-3 text-left transition hover:bg-slate-50 ${active ? 'border-indigo-400 ring-1 ring-indigo-200' : 'border-slate-200'}`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="min-w-0 truncate font-medium text-slate-900">{item.name}</p>
                      <div className="flex items-center gap-2">
                        {typeof item.sentCount === 'number' ? <Badge variant="outline">{item.sentCount} sent</Badge> : null}
                        <StatusPill status={item.status || 'Draft'} />
                      </div>
                    </div>
                    <p className="mt-1 truncate text-xs text-slate-500">
                      {[item.channel && channelLabel(channels.find((c) => c.id === item.channel || c.externalId === item.id)) || item.channel, item.audienceTag && `tag: ${item.audienceTag}`, item.templateName && `template: ${item.templateName}`, item.scheduledAt].filter(Boolean).join(' · ')}
                    </p>
                    {item.lastError ? <p className="mt-1 truncate text-xs text-rose-600">{item.lastError}</p> : null}
                  </button>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}