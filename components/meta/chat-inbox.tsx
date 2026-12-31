'use client'

import { useEffect, useMemo, useRef, useState, type ComponentType } from 'react'
import { AlertCircle, Check, CheckCheck, ChevronLeft, CloudDownload, MessageCircle, MessageSquare, MessagesSquare, Pin, Search, Send, Zap } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { metaApi } from '@/lib/meta/client'
import { InstagramGlyph, MessengerGlyph } from '@/components/meta/channel-glyphs'
import type { MetaCannedReply, MetaChannel, MetaCompanyUser, MetaConversationThread, MetaInteraction } from '@/lib/types'

/**
 * WhatsApp-desktop style inbox for the Meta workspace.
 *
 * Layout contract (mirrors WhatsApp Web):
 * - Left pane: fixed header (title, sync, search, channel filter chips) + independently scrollable chat list.
 * - Right pane: fixed header (avatar, name, channel identity, assignment) + scrollable message area + fixed composer.
 * - Below `lg` the two panes become one screen at a time: list, or chat with a back button.
 *
 * Tick marks are honest, not simulated: Meta's delivery receipts arrive as
 * webhook `statuses` events and are stored as direction=System interaction rows
 * whose `payload_json.item` carries `{ id, status }`. We map those receipts
 * onto outbound bubbles by message id — sent (✓), delivered (✓✓), read (blue ✓✓).
 * A typing bubble flashes while a realtime pulse brings fresh activity into the
 * open conversation, so live incoming messages feel like WhatsApp's typing overlay.
 */

export type ChatInboxProps = {
  threads: MetaConversationThread[]
  selected: MetaConversationThread | null
  messages: MetaInteraction[]
  messageText: string
  setMessageText: (value: string) => void
  templateName: string
  setTemplateName: (value: string) => void
  channels: MetaChannel[]
  users: MetaCompanyUser[]
  canManage: boolean
  /** Disables send/sync while a workspace transition is in flight. */
  busy?: boolean
  /** Timestamp of the last realtime pulse that touched the open conversation; drives the typing overlay. */
  pulseAt?: number
  onSelect: (thread: MetaConversationThread) => void
  /** Mobile-only: clears the open conversation so the list screen returns. */
  onClearSelection?: () => void
  onSend: () => void
  onTemplate: () => void
  onAssign: (thread: MetaConversationThread, assignedTo: string) => void
  /** Optional: pin/unpin a conversation (server-persisted, sorts pinned chats to the top). */
  onPin?: (thread: MetaConversationThread) => void
  /** Manager-only history backfill button, rendered in the list pane header. */
  onSyncChats?: () => void
}

type Bucket = { key: string; label: string; icon: ComponentType<{ className?: string }>; activeChip: string; badge: string }

const BUCKETS: Record<string, Bucket> = {
  whatsapp: { key: 'whatsapp', label: 'WhatsApp', icon: MessageCircle, activeChip: 'border-emerald-500 bg-emerald-500 text-white', badge: 'text-emerald-600' },
  messenger: { key: 'messenger', label: 'Messenger', icon: MessengerGlyph, activeChip: 'border-sky-500 bg-sky-500 text-white', badge: 'text-sky-600' },
  instagram: { key: 'instagram', label: 'Instagram', icon: InstagramGlyph, activeChip: 'border-fuchsia-500 bg-fuchsia-500 text-white', badge: 'text-fuchsia-600' },
  other: { key: 'other', label: 'Other', icon: MessageSquare, activeChip: 'border-slate-700 bg-slate-700 text-white', badge: 'text-slate-500' },
}
const BUCKET_ORDER = ['whatsapp', 'messenger', 'instagram', 'other']

function hashCode(s: string): number {
  let h = 0
  for (let i = 0; i < s.length; i += 1) h = (h * 31 + s.charCodeAt(i)) | 0
  return Math.abs(h)
}

function initialsOf(name?: string | null): string {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return ''
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase()
}

function timeOf(iso?: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

function dayLabel(iso?: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const now = new Date()
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const startOfDay = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const diffDays = Math.round((startOfToday - startOfDay) / 86_400_000)
  if (diffDays === 0) return 'Today'
  if (diffDays === 1) return 'Yesterday'
  if (diffDays < 7) return d.toLocaleDateString([], { weekday: 'long' })
  return d.toLocaleDateString([], { day: 'numeric', month: 'short' })
}

/** Resolve a thread's channel to a bucket key using the connected-channels list first, string heuristics as fallback. */
function bucketKeyOf(thread: MetaConversationThread, channels: MetaChannel[]): string {
  const ch = channels.find((c) => c.id === thread.channel || c.externalId === thread.channel)
  const type = ch?.type || `${thread.channel ?? ''} ${thread.conversationId}`
  if (/whatsapp/i.test(type)) return 'whatsapp'
  if (/instagram/i.test(type)) return 'instagram'
  if (/messenger|facebook page/i.test(type)) return 'messenger'
  return 'other'
}

/** Deterministic per-contact avatar color so a conversation always looks the same. */
const AVATAR_COLORS = ['bg-indigo-500', 'bg-emerald-500', 'bg-amber-500', 'bg-rose-500', 'bg-sky-500', 'bg-violet-500', 'bg-teal-500', 'bg-orange-500']

function Avatar({ thread, channels, size = 'md' }: { thread: MetaConversationThread; channels: MetaChannel[]; size?: 'sm' | 'md' | 'lg' }) {
  const seed = `${thread.senderName || ''}${thread.senderContact || ''}${thread.conversationId}`
  const color = AVATAR_COLORS[hashCode(seed) % AVATAR_COLORS.length]
  const label = initialsOf(thread.senderName) || (thread.senderContact || '').replace(/\D/g, '').slice(-2) || '?'
  const bucket = BUCKETS[bucketKeyOf(thread, channels)] ?? BUCKETS.other
  const BucketIcon = bucket.icon
  const dim = size === 'lg' ? 'size-11' : size === 'sm' ? 'size-8' : 'size-10'
  const iconDim = size === 'lg' ? 'size-3.5' : size === 'sm' ? 'size-2.5' : 'size-3'
  return (
    <span className="relative inline-flex shrink-0">
      <span className={`flex ${dim} items-center justify-center rounded-full text-sm font-bold text-white ${color}`}>{label}</span>
      <span className="absolute -bottom-0.5 -right-0.5 rounded-full bg-white p-px shadow-sm">
        <BucketIcon className={`${iconDim} ${bucket.badge}`} />
      </span>
    </span>
  )
}

type TickKind = 'none' | 'sent' | 'delivered' | 'read' | 'failed'

function Ticks({ kind }: { kind: TickKind }) {
  if (kind === 'failed') return <AlertCircle className="size-3.5 shrink-0 text-rose-500" aria-label="Failed" />
  if (kind === 'read') return <CheckCheck className="size-3.5 shrink-0 text-[#53bdeb]" aria-label="Read" />
  if (kind === 'delivered') return <CheckCheck className="size-3.5 shrink-0 text-slate-400" aria-label="Delivered" />
  if (kind === 'sent') return <Check className="size-3.5 shrink-0 text-slate-400" aria-label="Sent" />
  return null
}

/** Scan delivery-receipt System rows: wamid → latest status, plus the row names to hide. */
function scanReceipts(messages: MetaInteraction[]): { byWamid: Map<string, string>; receiptRows: Set<string> } {
  const byWamid = new Map<string, string>()
  const receiptRows = new Set<string>()
  for (const m of messages) {
    if (m.direction !== 'System') continue
    if (!m.payload_json) continue
    try {
      const parsed = JSON.parse(m.payload_json)
      const item = parsed?.item
      if (item && typeof item === 'object' && typeof item.id === 'string' && typeof item.status === 'string') {
        byWamid.set(item.id, String(item.status).toLowerCase())
        receiptRows.add(m.name)
      }
    } catch {
      /* non-JSON payload — ignore */
    }
  }
  return { byWamid, receiptRows }
}

function tickKindOf(m: MetaInteraction, receipts: Map<string, string>): TickKind {
  if (m.direction !== 'Outbound') return 'none'
  if (/fail/i.test(m.status || '')) return 'failed'
  const receipt = m.external_event_id ? receipts.get(m.external_event_id) : undefined
  if (receipt) {
    if (/read/i.test(receipt)) return 'read'
    if (/deliver/i.test(receipt)) return 'delivered'
    return 'sent'
  }
  return 'sent'
}

function TypingBubble() {
  return (
    <div className="mb-1.5 flex justify-start" aria-label="Incoming activity">
      <div className="flex items-center gap-1 rounded-xl bg-white px-3 py-2.5 shadow-sm">
        {[0, 150, 300].map((delay) => (
          <span key={delay} className="size-1.5 animate-bounce rounded-full bg-slate-400" style={{ animationDelay: `${delay}ms` }} />
        ))}
      </div>
    </div>
  )
}

export function ChatInbox(props: ChatInboxProps) {
  const { threads, selected, messages, channels, busy, pulseAt, onSelect, onClearSelection, onSend, onTemplate, onAssign, onPin, onSyncChats } = props
  const { messageText, setMessageText, templateName, setTemplateName } = props
  const [filter, setFilter] = useState('all')
  const [query, setQuery] = useState('')
  const [typing, setTyping] = useState(false)
  // ManyChat-style saved replies: lazily loaded the first time the composer's
  // bolt picker opens, then cached for the session.
  const [cannedOpen, setCannedOpen] = useState(false)
  const [canned, setCanned] = useState<MetaCannedReply[] | null>(null)
  const [cannedQuery, setCannedQuery] = useState('')
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!cannedOpen || canned) return
    const timer = setTimeout(() => {
      void metaApi.cannedReplies({ page: 1, page_size: 100 }).then(setCanned).catch(() => setCanned([]))
    }, 0)
    return () => clearTimeout(timer)
  }, [cannedOpen, canned])

  // A new conversation closes any open picker.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCannedOpen(false)
  }, [selected?.conversationId])

  // Typing overlay: flash the WhatsApp-style dots bubble whenever a realtime
  // pulse moves the open conversation, then settle once messages reload.
  useEffect(() => {
    if (!pulseAt) return
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTyping(true)
    const timer = setTimeout(() => setTyping(false), 900)
    return () => clearTimeout(timer)
  }, [pulseAt])

  // Keep the message area pinned to the newest message (WhatsApp behavior).
  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [messages.length, typing, selected?.conversationId])

  const receipts = useMemo(() => scanReceipts(messages), [messages])
  // Delivery-receipt rows are bookkeeping — the bubble ticks convey them
  // WhatsApp-desktop style, so they stay out of the visible transcript.
  const visibleMessages = useMemo(() => messages.filter((m) => !receipts.receiptRows.has(m.name)), [messages, receipts])

  const cannedFiltered = useMemo(() => {
    if (!canned) return []
    const term = cannedQuery.trim().toLowerCase()
    if (!term) return canned
    return canned.filter((r) => `${r.title ?? ''} ${r.message ?? r.body ?? ''}`.toLowerCase().includes(term))
  }, [canned, cannedQuery])

  /** Insert a saved reply into the composer (append when text already exists). */
  function insertCanned(reply: MetaCannedReply) {
    const text = reply.message ?? reply.body ?? ''
    setMessageText(messageText ? `${messageText}${messageText.endsWith(' ') ? '' : ' '}${text}` : text)
    setCannedOpen(false)
  }

  const bucketCounts = useMemo(() => {
    const counts = new Map<string, number>()
    for (const t of threads) {
      const key = bucketKeyOf(t, channels)
      counts.set(key, (counts.get(key) ?? 0) + 1)
    }
    return counts
  }, [threads, channels])

  const activeBuckets = BUCKET_ORDER.filter((key) => (bucketCounts.get(key) ?? 0) > 0)

  // Server-side message search: the loaded thread list is capped (page_size 25),
  // so a non-empty query fetches matching conversations from the ERP instead of
  // only filtering what happens to be on screen. Debounced; null = no query.
  const [serverMatches, setServerMatches] = useState<MetaConversationThread[] | null>(null)
  useEffect(() => {
    const term = query.trim()
    const timer = setTimeout(() => {
      if (!term) {
        setServerMatches(null)
        return
      }
      void metaApi.threads({ search: term, page_size: 100 }).then((r) => setServerMatches(r?.data ?? [])).catch(() => setServerMatches([]))
    }, term ? 350 : 0)
    return () => clearTimeout(timer)
  }, [query])

  const visibleThreads = useMemo(() => {
    const term = query.trim().toLowerCase()
    const base = term && serverMatches ? serverMatches : threads
    return base.filter((t) => {
      if (filter !== 'all' && bucketKeyOf(t, channels) !== filter) return false
      // Server search already matched on full message text; only client-filter
      // the locally loaded list while the debounced request is in flight.
      if (!term || serverMatches) return true
      const hay = `${t.senderName ?? ''} ${t.senderContact ?? ''} ${t.lastMessage ?? ''} ${t.conversationId}`.toLowerCase()
      return hay.includes(term)
    })
  }, [threads, serverMatches, filter, query, channels])

  return (
    <div className="flex h-[calc(100svh-15rem)] min-h-[420px] overflow-hidden rounded-xl border border-slate-200/70 bg-white shadow-sm lg:h-full">
      {/* ── Conversation list pane (fixed header, scrollable list) ── */}
      <aside className={`${selected ? 'hidden lg:flex' : 'flex'} w-full min-w-0 flex-col border-slate-200 lg:w-[340px] lg:shrink-0 lg:border-r`}>
        <div className="shrink-0 space-y-2 border-b border-slate-200 p-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <p className="text-sm font-bold text-slate-900">Chats</p>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-500">{visibleThreads.length}</span>
            </div>
            {onSyncChats ? (
              <Button size="sm" variant="outline" onClick={onSyncChats} disabled={busy}>
                <CloudDownload className={busy ? 'size-4 animate-spin' : 'size-4'} />Sync chats
              </Button>
            ) : null}
          </div>
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <Input className="h-9 rounded-full border-none bg-slate-100 pl-8 text-sm" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search chats and messages" aria-label="Search chats and messages" />
          </div>
          {activeBuckets.length > 1 ? (
            <div className="flex gap-1.5 overflow-x-auto pb-0.5" role="tablist" aria-label="Filter chats by channel">
              <button type="button" role="tab" aria-selected={filter === 'all'} onClick={() => setFilter('all')} className={`shrink-0 rounded-full border px-2.5 py-1 text-xs font-medium transition ${filter === 'all' ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'}`}>
                All<span className="ml-1 opacity-60">{threads.length}</span>
              </button>
              {activeBuckets.map((key) => {
                const bucket = BUCKETS[key]
                const Icon = bucket.icon
                const active = filter === key
                return (
                  <button key={key} type="button" role="tab" aria-selected={active} onClick={() => setFilter(key)} className={`shrink-0 rounded-full border px-2.5 py-1 text-xs font-medium transition ${active ? bucket.activeChip : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'}`}>
                    <Icon className="mr-1 inline size-3 align-[-2px]" />{bucket.label}<span className="ml-1 opacity-60">{bucketCounts.get(key)}</span>
                  </button>
                )
              })}
            </div>
          ) : null}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          {visibleThreads.length ? (
            visibleThreads.map((t) => {
              const active = selected?.conversationId === t.conversationId
              return (
                <button key={t.conversationId} type="button" onClick={() => onSelect(t)} className={`flex w-full items-center gap-3 border-b border-slate-100 px-3 py-2.5 text-left transition ${active ? 'bg-indigo-50/70' : 'hover:bg-slate-50'}`}>
                  <Avatar thread={t} channels={channels} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-semibold text-slate-900">{t.senderName || t.senderContact || t.conversationId}</span>
                      <span className="shrink-0 text-[11px] text-slate-400">{timeOf(t.lastReceivedAt) || dayLabel(t.lastReceivedAt)}</span>
                    </span>
                    <span className="mt-0.5 flex items-center justify-between gap-2">
                      <span className="flex min-w-0 items-center gap-1 text-xs text-slate-500">
                        {t.lastDirection === 'Outbound' ? <Ticks kind="sent" /> : null}
                        <span className="truncate">{t.lastMessage || `Channel: ${t.channel || 'unknown'}`}</span>
                      </span>
                      <span className="shrink-0 rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">{t.messageCount}</span>
                    </span>
                  </span>
                  {onPin ? (
                    <span
                      role="button"
                      tabIndex={-1}
                      aria-label={t.pinned ? 'Unpin conversation' : 'Pin conversation'}
                      title={t.pinned ? 'Unpin' : 'Pin to top'}
                      onClick={(e) => { e.stopPropagation(); onPin(t) }}
                      className={`shrink-0 rounded-full p-1 transition ${t.pinned ? 'text-indigo-500 hover:bg-indigo-100' : 'text-slate-300 hover:bg-slate-100 hover:text-slate-500'}`}
                    >
                      <Pin className={`size-3.5 ${t.pinned ? 'fill-indigo-200' : ''}`} />
                    </span>
                  ) : null}
                </button>
              )
            })
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center">
              <MessagesSquare className="size-8 text-slate-300" />
              <p className="text-sm text-slate-500">{threads.length ? 'No chats match the current filter.' : 'No conversations yet. Webhooks must deliver events first.'}</p>
            </div>
          )}
        </div>
      </aside>

      {/* ── Chat pane (fixed header, scrollable messages, fixed composer) ── */}
      <section className={`${selected ? 'flex' : 'hidden lg:flex'} min-w-0 flex-1 flex-col`}>
        <header className="flex shrink-0 items-center gap-2.5 border-b border-slate-200 bg-slate-50 px-3 py-2">
          {selected ? (
            <>
              <button type="button" onClick={onClearSelection} className="rounded-full p-1 text-slate-500 transition hover:bg-slate-200 lg:hidden" aria-label="Back to chat list">
                <ChevronLeft className="size-5" />
              </button>
              <Avatar thread={selected} channels={channels} size="lg" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-slate-900">{selected.senderName || selected.senderContact || selected.conversationId}</p>
                <p className="truncate text-xs text-slate-500">
                  {BUCKETS[bucketKeyOf(selected, channels)]?.label}
                  {selected.assignedTo ? ` · assigned to ${selected.assignedTo}` : ' · unassigned'}
                </p>
              </div>
              {props.canManage ? (
                <select className="max-w-[140px] shrink-0 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs" value={selected.assignedTo || ''} onChange={(e) => onAssign(selected, e.target.value)} aria-label="Assign conversation">
                  <option value="">Unassigned</option>
                  {props.users.map((u) => <option key={u.id} value={u.id}>{u.fullName}</option>)}
                </select>
              ) : null}
            </>
          ) : (
            <p className="text-sm text-slate-500">Select a conversation to start chatting</p>
          )}
        </header>

        <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto bg-[#efeae2] px-3 py-3 sm:px-4">
          {selected ? (
            <>
              {visibleMessages.map((m, index) => {
                const day = dayLabel(m.received_at)
                const prevDay = index > 0 ? dayLabel(visibleMessages[index - 1].received_at) : null
                return (
                  <div key={m.name}>
                    {day !== prevDay ? (
                      <div className="my-2 flex justify-center">
                        <span className="rounded-lg bg-white/85 px-2.5 py-1 text-[11px] font-medium text-slate-500 shadow-sm">{day || 'Unknown date'}</span>
                      </div>
                    ) : null}
                    {m.direction === 'System' ? (
                      <div className="mb-1.5 flex justify-center">
                        <span className="max-w-[85%] rounded-lg bg-white/70 px-2.5 py-1 text-center text-[11px] text-slate-500">{m.message_text || 'System event'}</span>
                      </div>
                    ) : (
                      <div className={`mb-1.5 flex ${m.direction === 'Outbound' ? 'justify-end' : 'justify-start'}`}>
                        <div className={`max-w-[85%] rounded-xl px-3 py-2 text-sm shadow-sm sm:max-w-[70%] ${m.direction === 'Outbound' ? 'bg-[#d9fdd3] text-slate-900' : 'bg-white text-slate-900'}`}>
                          <p className="whitespace-pre-wrap break-words">{m.message_text || (m.content_type ? `Attachment: ${m.content_type}` : '(no text)')}</p>
                          <p className="mt-0.5 flex items-center justify-end gap-1 text-[10px] text-slate-500">
                            <span>{timeOf(m.received_at)}</span>
                            <Ticks kind={tickKindOf(m, receipts.byWamid)} />
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                )
              })}
              {typing ? <TypingBubble /> : null}
              {!messages.length && !typing ? (
                <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
                  <MessageSquare className="size-8 text-slate-300" />
                  <p className="text-sm text-slate-500">No messages loaded for this conversation.</p>
                </div>
              ) : null}
            </>
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center">
              <MessagesSquare className="size-8 text-slate-300" />
              <p className="text-sm text-slate-500">Select a conversation from the list to see messages here.</p>
            </div>
          )}
        </div>

        <footer className="relative shrink-0 border-t border-slate-200 bg-white p-2 sm:p-2.5">
          {selected ? (
            <div className="space-y-1.5">
              {cannedOpen ? (
                <div className="absolute inset-x-2 bottom-full z-20 mb-1 rounded-xl border border-slate-200 bg-white p-2 shadow-lg sm:inset-x-2.5">
                  <div className="mb-1.5 flex items-center gap-2">
                    <Input className="h-8 text-xs" value={cannedQuery} onChange={(e) => setCannedQuery(e.target.value)} placeholder="Search saved replies…" aria-label="Search saved replies" autoFocus />
                    <span className="shrink-0 text-[11px] text-slate-400">{canned ? `${cannedFiltered.length} saved` : 'Loading…'}</span>
                  </div>
                  <ul className="max-h-56 space-y-0.5 overflow-y-auto">
                    {cannedFiltered.map((reply) => (
                      <li key={reply.id ?? reply.name}>
                        <button type="button" onClick={() => insertCanned(reply)} className="flex w-full flex-col items-start gap-0.5 rounded-lg px-2 py-1.5 text-left transition hover:bg-indigo-50">
                          <span className="flex w-full items-center justify-between gap-2">
                            <span className="truncate text-xs font-semibold text-slate-900">{reply.title || reply.id || reply.name}</span>
                            {reply.language ? <span className="shrink-0 text-[10px] text-slate-400">{reply.language}</span> : null}
                          </span>
                          <span className="line-clamp-2 text-xs text-slate-500">{reply.message ?? reply.body}</span>
                        </button>
                      </li>
                    ))}
                    {!cannedFiltered.length ? (
                      <li className="px-2 py-3 text-center text-xs text-slate-400">{canned ? 'No saved replies match. Add them from the Replies tab.' : 'Loading saved replies…'}</li>
                    ) : null}
                  </ul>
                </div>
              ) : null}
              <div className="flex items-end gap-2">
                <div className="flex min-w-0 flex-1 items-end rounded-2xl bg-slate-100 px-3 py-1.5">
                  <textarea
                    rows={1}
                    value={messageText}
                    onChange={(e) => {
                      setMessageText(e.target.value)
                      const el = e.target
                      el.style.height = 'auto'
                      el.style.height = `${Math.min(el.scrollHeight, 128)}px`
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault()
                        if (messageText.trim()) onSend()
                      }
                    }}
                    placeholder="Type a message"
                    aria-label="Message text"
                    className="max-h-32 min-h-[24px] w-full flex-1 resize-none bg-transparent text-sm outline-none placeholder:text-slate-400"
                  />
                </div>
                <Button size="sm" variant="outline" onClick={() => setCannedOpen((open) => !open)} disabled={!selected || busy} aria-expanded={cannedOpen} aria-label="Canned replies" title="Canned replies" className={`size-9 shrink-0 rounded-full p-0 ${cannedOpen ? 'border-indigo-300 bg-indigo-50 text-indigo-600' : ''}`}>
                  <Zap className="size-4" />
                </Button>
                <Button size="sm" onClick={onSend} disabled={!selected || !messageText.trim() || busy} className="size-9 shrink-0 rounded-full bg-emerald-500 p-0 hover:bg-emerald-600" aria-label="Send message">
                  <Send className="size-4" />
                </Button>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Input className="h-8 max-w-[200px] text-xs" value={templateName} onChange={(e) => setTemplateName(e.target.value)} placeholder="Template name" aria-label="WhatsApp template name" />
                <Button size="sm" variant="outline" onClick={onTemplate} disabled={!selected || !templateName.trim() || busy}>Send template</Button>
                <p className="text-[11px] text-slate-400">WhatsApp templates need approved template names.</p>
              </div>
            </div>
          ) : (
            <p className="px-1 text-xs text-slate-400">Open a conversation to send messages.</p>
          )}
        </footer>
      </section>
    </div>
  )
}