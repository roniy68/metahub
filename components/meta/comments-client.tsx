'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { BadgeCheck, ChevronLeft, EyeOff, MessageSquareText, RefreshCw, Search, Send, Trash2, UserRound, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { getApiErrorMessage } from '@/lib/api/client'
import { metaApi } from '@/lib/meta/client'
import type { MetaChannel, MetaInteraction } from '@/lib/types'

/**
 * Comments moderation queue — ManyChat-parity triage surface (WhatsApp-desktop
 * fixed-pane pattern, same contract as ContactsClient):
 * - Left pane: fixed header (search + moderation status chips) + scrollable queue.
 * - Right pane: fixed comment header + scrollable detail + fixed reply composer.
 *
 * Graph moderation runs through the existing feed_action BFF (hide/delete,
 * manager-only) and the comments/reply BFF (reply, manager or assigned agent).
 * The backend mirrors Hidden/Deleted back onto the CW Meta Interaction row, so
 * the queue reflects triage state after a reload without re-querying Meta.
 */

type StatusFilter = 'all' | 'open' | 'hidden' | 'deleted'

const STATUS_CHIPS: Array<{ id: StatusFilter; label: string; active: string }> = [
  { id: 'all', label: 'All', active: 'border-slate-900 bg-slate-900 text-white' },
  { id: 'open', label: 'Open', active: 'border-emerald-500 bg-emerald-500 text-white' },
  { id: 'hidden', label: 'Hidden', active: 'border-amber-500 bg-amber-500 text-white' },
  { id: 'deleted', label: 'Deleted', active: 'border-rose-500 bg-rose-500 text-white' },
]

function hashCode(s: string): number {
  let h = 0
  for (let i = 0; i < s.length; i += 1) h = (h * 31 + s.charCodeAt(i)) | 0
  return Math.abs(h)
}

const AVATAR_COLORS = ['bg-indigo-500', 'bg-emerald-500', 'bg-amber-500', 'bg-rose-500', 'bg-sky-500', 'bg-violet-500', 'bg-teal-500', 'bg-orange-500']

function dayLabel(iso?: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const now = new Date()
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const startOfDay = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const diffDays = Math.round((startOfToday - startOfDay) / 86_400_000)
  if (diffDays === 0) return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  if (diffDays === 1) return 'Yesterday'
  if (diffDays < 7) return d.toLocaleDateString([], { weekday: 'long' })
  return d.toLocaleDateString([], { day: 'numeric', month: 'short' })
}

function channelLabelOf(row: MetaInteraction, channels: MetaChannel[]): string {
  const ch = channels.find((c) => c.id === row.channel || c.name === row.channel || c.externalId === row.channel)
  return ch?.type || ch?.name || row.channel || 'Channel'
}

/** Comment rows may be keyed `{post_id}_{comment_id}` or bare; Graph wants the bare id. */
function bareCommentId(externalEventId?: string | null): string {
  const id = externalEventId || ''
  return id.includes('_') ? id.split('_').pop() || id : id
}

function StatusChip({ status }: { status: string }) {
  const s = (status || '').toLowerCase()
  const tone = s === 'hidden' ? 'bg-amber-100 text-amber-700' : s === 'deleted' ? 'bg-rose-100 text-rose-700' : s === 'received' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${tone}`}>{status || 'Received'}</span>
}

export function CommentsClient({ company, channels, canManage }: { company: string; channels: MetaChannel[]; canManage: boolean }) {
  const [rows, setRows] = useState<MetaInteraction[]>([])
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [selectedId, setSelectedId] = useState('')
  const [replyText, setReplyText] = useState('')
  const [busy, setBusy] = useState<'reply' | 'hide' | 'delete' | ''>('')
  const [confirmDelete, setConfirmDelete] = useState(false)

  const load = useCallback(async (term: string) => {
    setLoading(true)
    setError('')
    try {
      const res = await metaApi.interactions({ company: company || undefined, event_type: 'Comment', search: term || undefined, page: 1, page_size: 100 })
      const data = res?.data ?? []
      setRows(data)
      setSelectedId((current) => (current && data.some((row) => row.name === current) ? current : data[0]?.name ?? ''))
    } catch (err) {
      setError(getApiErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [company])

  useEffect(() => {
    const timer = setTimeout(() => { void load(search) }, 300)
    return () => clearTimeout(timer)
  }, [load, search])

  const statusCounts = useMemo(() => {
    const counts = { open: 0, hidden: 0, deleted: 0 }
    for (const row of rows) {
      const s = (row.status || '').toLowerCase()
      if (s === 'hidden') counts.hidden += 1
      else if (s === 'deleted') counts.deleted += 1
      else counts.open += 1
    }
    return counts
  }, [rows])

  const visibleRows = useMemo(() => {
    if (statusFilter === 'all') return rows
    return rows.filter((row) => {
      const s = (row.status || '').toLowerCase()
      if (statusFilter === 'hidden') return s === 'hidden'
      if (statusFilter === 'deleted') return s === 'deleted'
      return s !== 'hidden' && s !== 'deleted'
    })
  }, [rows, statusFilter])

  const selected = rows.find((row) => row.name === selectedId) ?? null

  async function runAction(action: 'reply' | 'hide' | 'delete') {
    if (!selected) return
    setBusy(action)
    setError('')
    try {
      if (action === 'reply') {
        const message = replyText.trim()
        if (!message) { setBusy(''); return }
        await metaApi.replyComment({ channel: selected.channel, comment_id: bareCommentId(selected.external_event_id), message })
        setReplyText('')
        setNotice('Reply posted to Meta.')
      } else {
        await metaApi.feedAction({ channel: selected.channel, object_id: selected.external_event_id ?? '', action, confirm: true })
        // Mirror the outcome locally; the backend persists it too.
        setRows((current) => current.map((row) => (row.name === selected.name ? { ...row, status: action === 'hide' ? 'Hidden' : 'Deleted' } : row)))
        setNotice(action === 'hide' ? 'Comment hidden on Meta.' : 'Comment deleted on Meta.')
      }
    } catch (err) {
      setError(getApiErrorMessage(err))
    } finally {
      setBusy('')
      setConfirmDelete(false)
    }
  }

  return (
    <div className="flex h-[calc(100svh-15rem)] min-h-[420px] overflow-hidden rounded-xl border border-slate-200/70 bg-white shadow-sm lg:h-full">
      {/* ── Queue pane ── */}
      <aside className={`${selected ? 'hidden lg:flex' : 'flex'} w-full min-w-0 flex-col border-slate-200 lg:w-[340px] lg:shrink-0 lg:border-r`}>
        <div className="shrink-0 space-y-2 border-b border-slate-200 p-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <p className="text-sm font-bold text-slate-900">Comment queue</p>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-500">{visibleRows.length}</span>
            </div>
            <Button size="sm" variant="outline" onClick={() => void load(search)} disabled={loading} aria-label="Refresh comments">
              <RefreshCw className={loading ? 'size-4 animate-spin' : 'size-4'} />
            </Button>
          </div>
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <Input className="h-9 rounded-full border-none bg-slate-100 pl-8 text-sm" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search comments" />
          </div>
          <div className="flex gap-1.5 overflow-x-auto pb-0.5" role="tablist" aria-label="Filter comments by moderation status">
            {STATUS_CHIPS.map((chip) => {
              const active = statusFilter === chip.id
              const count = chip.id === 'all' ? rows.length : statusCounts[chip.id as 'open' | 'hidden' | 'deleted']
              return (
                <button key={chip.id} type="button" role="tab" aria-selected={active} onClick={() => setStatusFilter(chip.id)} className={`shrink-0 rounded-full border px-2.5 py-1 text-xs font-medium transition ${active ? chip.active : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'}`}>
                  {chip.label}<span className="ml-1 opacity-60">{count}</span>
                </button>
              )
            })}
          </div>
          {error ? <p className="rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs text-rose-600">{error}</p> : null}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          {loading && !rows.length ? (
            <div className="space-y-2 p-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="animate-pulse rounded-lg border border-slate-100 p-3">
                  <div className="h-3 w-1/3 rounded bg-slate-200" />
                  <div className="mt-2 h-3 w-full rounded bg-slate-100" />
                </div>
              ))}
            </div>
          ) : visibleRows.length ? (
            visibleRows.map((row) => {
              const active = selectedId === row.name
              const seed = `${row.sender_name || ''}${row.external_user_id || row.name}`
              const color = AVATAR_COLORS[hashCode(seed) % AVATAR_COLORS.length]
              const initials = (row.sender_name || row.external_user_id || '?').trim().slice(0, 2).toUpperCase()
              return (
                <button key={row.name} type="button" onClick={() => { setSelectedId(row.name); setConfirmDelete(false) }} className={`flex w-full items-start gap-3 border-b border-slate-100 px-3 py-2.5 text-left transition ${active ? 'bg-indigo-50/70' : 'hover:bg-slate-50'}`}>
                  <span className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white ${color}`}>{initials}</span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-semibold text-slate-900">{row.sender_name || row.external_user_id || 'Unknown sender'}</span>
                      <span className="shrink-0 text-[11px] text-slate-400">{dayLabel(row.received_at)}</span>
                    </span>
                    <span className="mt-0.5 line-clamp-2 block text-xs text-slate-500">{row.message_text || '(no text)'}</span>
                    <span className="mt-1 flex items-center gap-1.5">
                      <StatusChip status={row.status} />
                      {row.crm_lead ? <BadgeCheck className="size-3.5 shrink-0 text-indigo-500" aria-label="Has CRM Lead" /> : null}
                      <span className="truncate text-[10px] text-slate-400">{channelLabelOf(row, channels)}</span>
                    </span>
                  </span>
                </button>
              )
            })
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center">
              <MessageSquareText className="size-8 text-slate-300" />
              <p className="text-sm text-slate-500">{rows.length ? 'No comments match the current filter.' : 'No comments yet. Webhook feed comments and history sync populate this queue.'}</p>
            </div>
          )}
        </div>
      </aside>

      {/* ── Detail pane ── */}
      <section className={`${selected ? 'flex' : 'hidden lg:flex'} min-w-0 flex-1 flex-col`}>
        <header className="flex shrink-0 items-center gap-2.5 border-b border-slate-200 bg-slate-50 px-3 py-2">
          {selected ? (
            <>
              <button type="button" onClick={() => setSelectedId('')} className="rounded-full p-1 text-slate-500 transition hover:bg-slate-200 lg:hidden" aria-label="Back to comment queue">
                <ChevronLeft className="size-5" />
              </button>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-slate-900">{selected.sender_name || selected.external_user_id || 'Unknown sender'}</p>
                <p className="truncate text-xs text-slate-500">
                  {channelLabelOf(selected, channels)}
                  {selected.external_user_id ? ` · ID: ${selected.external_user_id}` : ''}
                  {selected.received_at ? ` · ${dayLabel(selected.received_at)}` : ''}
                </p>
              </div>
              <StatusChip status={selected.status} />
              {canManage && (selected.status || '').toLowerCase() !== 'deleted' ? (
                <Button size="sm" variant="outline" onClick={() => void runAction('hide')} disabled={busy !== '' || (selected.status || '').toLowerCase() === 'hidden'}>
                  <EyeOff className="size-4" />{(selected.status || '').toLowerCase() === 'hidden' ? 'Hidden' : 'Hide'}
                </Button>
              ) : null}
              {canManage && confirmDelete ? (
                <div className="flex items-center gap-1.5">
                  <Button size="sm" variant="destructive" onClick={() => void runAction('delete')} disabled={busy !== ''}>
                    <Trash2 className={busy === 'delete' ? 'size-4 animate-spin' : 'size-4'} />Confirm
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setConfirmDelete(false)} aria-label="Cancel delete"><X className="size-4" /></Button>
                </div>
              ) : canManage ? (
                <Button size="sm" variant="outline" className="text-rose-600" onClick={() => setConfirmDelete(true)} disabled={busy !== '' || (selected.status || '').toLowerCase() === 'deleted'}>
                  <Trash2 className="size-4" />Delete
                </Button>
              ) : null}
            </>
          ) : (
            <p className="text-sm text-slate-500">Select a comment to review and moderate</p>
          )}
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto bg-slate-50/60 p-3 sm:p-4">
          {selected ? (
            <div className="space-y-4">
              {notice ? (
                <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
                  <span>{notice}</span>
                  <button type="button" onClick={() => setNotice('')} className="rounded-full p-0.5 hover:bg-emerald-100" aria-label="Dismiss notice"><X className="size-3.5" /></button>
                </div>
              ) : null}

              <div className="rounded-xl border border-slate-200 bg-white p-3">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-400">Comment</p>
                <p className="mt-2 whitespace-pre-wrap break-words text-sm text-slate-800">{selected.message_text || '(no text)'}</p>
                <div className="mt-3 grid grid-cols-2 gap-2 lg:grid-cols-4">
                  <div className="rounded-lg border border-slate-100 bg-slate-50 px-3 py-2">
                    <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">Comment ID</p>
                    <p className="mt-0.5 truncate text-sm font-semibold text-slate-800" title={selected.external_event_id}>{selected.external_event_id || '—'}</p>
                  </div>
                  <div className="rounded-lg border border-slate-100 bg-slate-50 px-3 py-2">
                    <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">Post</p>
                    <p className="mt-0.5 truncate text-sm font-semibold text-slate-800" title={selected.parent_event_id}>{selected.parent_event_id || '—'}</p>
                  </div>
                  <div className="rounded-lg border border-slate-100 bg-slate-50 px-3 py-2">
                    <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">Assigned</p>
                    <p className="mt-0.5 truncate text-sm font-semibold text-slate-800">{selected.assigned_to || 'Unassigned'}</p>
                  </div>
                  <div className="rounded-lg border border-slate-100 bg-slate-50 px-3 py-2">
                    <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">CRM Lead</p>
                    <p className="mt-0.5 truncate text-sm font-semibold text-slate-800">{selected.crm_lead || '—'}</p>
                  </div>
                </div>
              </div>

              {/* Reply composer — fixed at the bottom of the pane on desktop */}
              <div className="rounded-xl border border-slate-200 bg-white p-3">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-400">Reply as page</p>
                <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-end">
                  <Textarea className="min-h-[64px] flex-1 text-sm" placeholder="Write a reply…" value={replyText} onChange={(e) => setReplyText(e.target.value)} maxLength={5000} />
                  <Button onClick={() => void runAction('reply')} disabled={busy !== '' || !replyText.trim()}>
                    <Send className={busy === 'reply' ? 'size-4 animate-spin' : 'size-4'} />{busy === 'reply' ? 'Posting…' : 'Send reply'}
                  </Button>
                </div>
                <p className="mt-1.5 text-[11px] text-slate-400">
                  Replies post publicly through the page token stored in ERP. {canManage ? '' : 'Hiding and deleting comments requires a Meta Manager.'}
                </p>
              </div>
            </div>
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center">
              <UserRound className="size-8 text-slate-300" />
              <p className="text-sm text-slate-500">Select a comment from the queue to read it, reply, hide it, or delete it.</p>
            </div>
          )}
        </div>
      </section>
    </div>
  )
}