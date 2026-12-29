'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Activity, Download, Phone, RefreshCcw, Send, Sparkles, Tag, Trash2, Zap } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Textarea } from '@/components/ui/textarea'
import { CallDialog } from '@/components/meta/call-dialog'
import { ChannelBadge } from '@/components/meta/channel-identity'
import { metaApi } from '@/lib/meta/client'
import { getApiErrorMessage, getCompanyContext } from '@/lib/api/client'
import { useCompanyContext } from '@/hooks/use-company-context'
import { movedSignals, useMetaRealtime } from '@/hooks/use-meta-realtime'
import type { MetaCannedReply, MetaConversation, MetaMessage, MetaWebhookEvent } from '@/lib/types'

/** Hard cap on how many remote attachments we render inline per conversation. */
const MAX_INLINE_MEDIA = 6

type MediaState = { status: 'loading' | 'ready' | 'error'; dataUrl?: string; contentType?: string; size?: number }

function attachmentUrlOf(message: MetaMessage): string | null {
  const candidate = message.mediaUrl ?? message.attachment ?? message.attachmentUrl ?? message.fileUrl ?? message.url
  return typeof candidate === 'string' && /^https?:\/\//i.test(candidate) ? candidate : null
}

function attachmentTypeOf(message: MetaMessage): string {
  return (message.attachmentType ?? message.messageType ?? '').toLowerCase()
}

function cannedTitle(reply: MetaCannedReply): string {
  return reply.title || reply.name || 'Canned reply'
}

function cannedBody(reply: MetaCannedReply): string {
  return reply.message || reply.body || ''
}

function cannedKey(reply: MetaCannedReply, index: number): string {
  return reply.name || reply.id || `canned-${index}`
}

/** Display name for a conversation row: contact object → external id → conversation key. */
function displayNameOf(item: MetaConversation): string {
  const contact = typeof item.contact === 'object' && item.contact ? item.contact : null
  return contact?.displayName || contact?.externalUserId || item.externalConversationId || item.conversationKey || 'Conversation'
}

/** Up to two initials for the avatar circle; falls back to a dot for ids that are not names. */
function initialsOf(name: string): string {
  const parts = name.replace(/[^\p{L}\p{N} ]/gu, ' ').trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return '?'
  return ((parts[0][0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase() || '?'
}

/** Compact relative time: now / 5m / 3h / 2d, then an absolute date past a week. */
function timeAgo(iso?: string | null): string {
  if (!iso) return ''
  const then = new Date(iso).getTime()
  if (Number.isNaN(then)) return iso
  const mins = Math.floor((Date.now() - then) / 60_000)
  if (mins < 1) return 'now'
  if (mins < 60) return `${mins}m`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days}d`
  return new Date(then).toLocaleDateString()
}

type ChannelStyle = { dot: string; avatar: string }
const CHANNEL_STYLE_RULES: Array<{ match: RegExp; style: ChannelStyle }> = [
  { match: /whatsapp/i, style: { dot: 'bg-emerald-500', avatar: 'bg-gradient-to-br from-emerald-400 to-teal-600' } },
  { match: /messenger|facebook/i, style: { dot: 'bg-[#0084ff]', avatar: 'bg-gradient-to-br from-[#0084ff] to-[#4a00e0]' } },
  { match: /instagram/i, style: { dot: 'bg-fuchsia-500', avatar: 'bg-gradient-to-br from-fuchsia-500 via-rose-500 to-amber-400' } },
  { match: /lead/i, style: { dot: 'bg-amber-500', avatar: 'bg-gradient-to-br from-amber-400 to-orange-600' } },
]
const FALLBACK_CHANNEL_STYLE: ChannelStyle = { dot: 'bg-slate-400', avatar: 'bg-gradient-to-br from-slate-500 to-slate-700' }

function channelStyle(label?: string | null): ChannelStyle {
  if (!label) return FALLBACK_CHANNEL_STYLE
  return CHANNEL_STYLE_RULES.find((rule) => rule.match.test(label))?.style ?? FALLBACK_CHANNEL_STYLE
}

function eventStatusTone(status?: string | null): string {
  const value = (status ?? '').toLowerCase()
  if (value.includes('fail') || value.includes('error') || value.includes('rejected')) return 'bg-rose-500'
  if (value.includes('process') || value.includes('accept') || value.includes('done') || value.includes('delivered') || value.includes('read')) return 'bg-emerald-500'
  return 'bg-amber-400'
}

/** Push-vs-poll transport indicator: green pulsing dot on socket, grey pill on polling fallback. */
function LiveDot({ connected }: { connected: boolean }) {
  return connected ? (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
      <span className="relative flex size-2">
        <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-75" />
        <span className="relative inline-flex size-2 rounded-full bg-emerald-500" />
      </span>
      Live
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
      <span className="size-2 rounded-full bg-slate-400" />
      Polling
    </span>
  )
}

export function InboxClient() {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [items, setItems] = useState<MetaConversation[]>([])
  const [selectedId, setSelectedId] = useState('')
  const [detail, setDetail] = useState<(MetaConversation & { messages?: { data?: MetaMessage[] } }) | null>(null)
  const [message, setMessage] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [cannedReplies, setCannedReplies] = useState<MetaCannedReply[]>([])
  const [cannedTitleDraft, setCannedTitleDraft] = useState('')
  const [cannedBodyDraft, setCannedBodyDraft] = useState('')
  const [media, setMedia] = useState<Record<string, MediaState>>({})
  /** Whether the click-to-call dialog is open for the selected conversation. */
  const [callOpen, setCallOpen] = useState(false)
  /** Bumped on every open so the dialog remounts with a fresh form. */
  const [callEpoch, setCallEpoch] = useState(0)
  /** In-flight AI handoff pin toggle for the selected conversation. */
  const [handoffSaving, setHandoffSaving] = useState(false)
  /** Recent webhook events for the on-screen live activity feed. */
  const [activity, setActivity] = useState<MetaWebhookEvent[]>([])
  /** Sentinel at the end of the message list, used for live scroll-to-bottom. */
  const bottomRef = useRef<HTMLDivElement | null>(null)

  const load = useCallback(async (term: string, silent = false) => {
    if (!silent) setLoading(true)
    if (!silent) setError('')
    try {
      const res = await metaApi.inboxConversations({ page: 1, page_size: 50, search: term || undefined })
      const rows = res.data ?? []
      setItems(rows)
      setPage(1)
      setTotal(res.meta?.total ?? rows.length)
      setSelectedId((current) => (current && rows.some((row) => row.id === current) ? current : rows[0]?.id ?? ''))
    } catch (err) {
      if (!silent) setError(getApiErrorMessage(err))
    } finally {
      if (!silent) setLoading(false)
    }
  }, [])

  const loadMore = useCallback(async () => {
    const next = page + 1
    setLoading(true)
    try {
      const res = await metaApi.inboxConversations({ page: next, page_size: 50, search: search || undefined })
      const rows = res.data ?? []
      setItems((prev) => [...prev, ...rows])
      setPage(next)
      setTotal(res.meta?.total ?? 0)
    } catch (err) {
      setError(getApiErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [page, search])

  const loadDetail = useCallback(async (id: string, silent = false) => {
    if (!id) { setDetail(null); return }
    try {
      const res = await metaApi.inboxConversation({ conversation: id, page: 1, page_size: 100 })
      setDetail(res)
    } catch (err) {
      if (!silent) setError(getApiErrorMessage(err))
    }
  }, [])

  const loadCannedReplies = useCallback(async () => {
    try {
      setCannedReplies(await metaApi.cannedReplies({ page: 1, page_size: 50 }))
    } catch {
      // Canned replies are an affordance; failures stay quiet.
      setCannedReplies([])
    }
  }, [])

  const loadActivity = useCallback(async () => {
    try {
      const res = await metaApi.webhookEvents({ company: getCompanyContext() || undefined, page_size: 12 })
      setActivity(res.data ?? [])
    } catch {
      // The activity feed is informational; failures stay quiet.
      setActivity([])
    }
  }, [])

  // Reload whenever the company context changes as well as on search edits.
  const companyContext = useCompanyContext()
  useEffect(() => {
    const timer = setTimeout(() => { void load(search) }, 300)
    return () => clearTimeout(timer)
  }, [load, search, companyContext])

  useEffect(() => {
    const timer = setTimeout(() => { void loadDetail(selectedId) }, 0)
    return () => clearTimeout(timer)
  }, [selectedId, loadDetail])

  useEffect(() => {
    const timer = setTimeout(() => { void loadCannedReplies() }, 0)
    return () => clearTimeout(timer)
  }, [loadCannedReplies])

  useEffect(() => {
    const timer = setTimeout(() => { void loadActivity() }, 0)
    return () => clearTimeout(timer)
  }, [loadActivity, companyContext])

  // Near-realtime: heavy reloads fire only when the watermark pulse shows the
  // current company's conversations moved — no blind 20s refetches. The socket
  // transport also drives the Live/Polling indicator and the activity feed.
  const { connected: liveConnected } = useMetaRealtime({
    enabled: true,
    onChange: (changed) => {
      const ctx = getCompanyContext()
      if (ctx && !changed.some((change) => change.company === ctx)) return
      if (!ctx || movedSignals(changed, 'conversations', ctx)) {
        void load(search, true)
        if (selectedId) void loadDetail(selectedId, true)
      }
      void loadActivity()
    },
  })

  async function send() {
    if (!selectedId || !message.trim()) return
    setLoading(true)
    try {
      await metaApi.sendInboxMessage({ conversation: selectedId, message: message.trim() })
      setMessage('')
      await load(search)
      await loadDetail(selectedId)
    } catch (err) {
      setError(getApiErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  /** Pin/unpin the AI handoff for the selected conversation. Optimistic; reverts on error. */
  async function toggleAIHandoff() {
    if (!selectedId || !detail || handoffSaving) return
    const previous = detail.ai_handoff ?? 0
    const next = previous ? 0 : 1
    setHandoffSaving(true)
    setDetail((current) => (current ? { ...current, ai_handoff: next } : current))
    try {
      await metaApi.setAIHandoff({ conversation: selectedId, enabled: Boolean(next) })
    } catch (err) {
      setDetail((current) => (current ? { ...current, ai_handoff: previous } : current))
      setError(getApiErrorMessage(err))
    } finally {
      setHandoffSaving(false)
    }
  }

  async function setStatus(status: string) {
    if (!selectedId) return
    try {
      await metaApi.setConversationStatus({ conversation: selectedId, status })
      await load(search)
      await loadDetail(selectedId)
    } catch (err) {
      setError(getApiErrorMessage(err))
    }
  }

  async function saveCannedReply() {
    const title = cannedTitleDraft.trim()
    const body = cannedBodyDraft.trim()
    if (!title || !body) {
      setError('Canned replies need both a title and a message body.')
      return
    }
    try {
      await metaApi.saveCannedReply({ title, message: body })
      setCannedTitleDraft('')
      setCannedBodyDraft('')
      setError('')
      await loadCannedReplies()
    } catch (err) {
      setError(getApiErrorMessage(err))
    }
  }

  async function deleteCannedReply(reply: MetaCannedReply) {
    const key = reply.name || reply.id
    if (!key) return
    try {
      await metaApi.deleteCannedReply({ id: key, name: key })
      await loadCannedReplies()
    } catch (err) {
      setError(getApiErrorMessage(err))
    }
  }

  function insertCanned(reply: MetaCannedReply) {
    const body = cannedBody(reply)
    if (!body) return
    setMessage((current) => (current.trim() ? `${current.trim()}\n${body}` : body))
  }

  async function loadMedia(url: string) {
    setMedia((prev) => ({ ...prev, [url]: { status: 'loading' } }))
    try {
      const payload = await metaApi.fetchMedia({ url })
      const base64 = payload?.data_base64
      const contentType = payload?.content_type || 'application/octet-stream'
      if (!base64) throw new Error('The backend returned no media payload.')
      setMedia((prev) => ({ ...prev, [url]: { status: 'ready', dataUrl: `data:${contentType};base64,${base64}`, contentType, size: payload?.size ?? undefined } }))
    } catch {
      setMedia((prev) => ({ ...prev, [url]: { status: 'error' } }))
    }
  }

  const messages = detail?.messages?.data ?? []
  // The conversation contact may be a bare id string or an embedded object.
  const conversationContact = typeof detail?.contact === 'object' && detail?.contact ? detail.contact : null
  const conversationPhone = conversationContact?.phone ?? null
  /** 1 = human has pinned this conversation; the AI stays silent until unpinned. */
  const aiHandoffPinned = Boolean(detail?.ai_handoff)
  const attachmentUrls: string[] = []
  for (const msg of messages) {
    const url = attachmentUrlOf(msg)
    if (url && !attachmentUrls.includes(url)) attachmentUrls.push(url)
    if (attachmentUrls.length >= MAX_INLINE_MEDIA) break
  }
  const detailName = detail ? displayNameOf(detail) : 'Select a conversation'

  // Live message pane: jumping to the newest message on conversation switch,
  // and following incoming socket-pushed messages only when the reader was
  // already near the bottom — never yanking someone reading history.
  useEffect(() => {
    const viewport = bottomRef.current?.closest('[data-slot="scroll-area-viewport"]') as HTMLElement | null
    viewport?.scrollTo({ top: viewport.scrollHeight })
  }, [selectedId])

  useEffect(() => {
    const viewport = bottomRef.current?.closest('[data-slot="scroll-area-viewport"]') as HTMLElement | null
    if (!viewport) return
    const nearBottom = viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight < 160
    if (nearBottom) viewport.scrollTo({ top: viewport.scrollHeight, behavior: 'smooth' })
  }, [messages.length])

  return (
    <div className="grid gap-4 lg:grid-cols-[340px_minmax(0,1fr)]">
      <div className="flex min-w-0 flex-col gap-4">
        <Card className="min-h-[50vh] lg:min-h-[70vh]">
          <CardHeader className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div><CardTitle className="flex items-center gap-2">Conversations <LiveDot connected={liveConnected} /></CardTitle><CardDescription>Unified WhatsApp, Messenger, Instagram, and Lead Ads threads — new messages arrive push-style over the Frappe socket.</CardDescription></div>
              <Button variant="outline" size="icon" onClick={() => void load(search)} disabled={loading} aria-label="Refresh conversations"><RefreshCcw className={loading ? 'size-4 animate-spin' : 'size-4'} /></Button>
            </div>
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search message or conversation..." />
          </CardHeader>
          <CardContent className="p-0">
            <ScrollArea className="h-[40vh] lg:h-[58vh]">
              <div className="divide-y divide-slate-100">
                {items.map((item) => {
                  const style = channelStyle(item.channelType || item.channel)
                  const name = displayNameOf(item)
                  const selected = selectedId === item.id
                  return (
                    <button key={item.id} className={`relative flex w-full items-start gap-3 px-4 py-3 text-left transition ${selected ? 'bg-indigo-50/80' : 'hover:bg-slate-50'}`} onClick={() => setSelectedId(item.id)}>
                      {selected ? <span className="absolute inset-y-1 left-0 w-1 rounded-r-full bg-gradient-to-b from-[#0084ff] to-[#7855ff]" aria-hidden /> : null}
                      <span className={`relative flex size-10 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white shadow-sm ${style.avatar}`}>
                        {initialsOf(name)}
                        {item.unreadCount ? (
                          <span className="absolute -right-1 -top-1 flex min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white ring-2 ring-white">
                            {item.unreadCount > 99 ? '99+' : item.unreadCount}
                          </span>
                        ) : null}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm font-semibold text-slate-900">{name}</span>
                          <span className="shrink-0 text-[10px] font-medium text-slate-400">{timeAgo(item.lastMessageAt)}</span>
                        </span>
                        <span className={`mt-0.5 block truncate text-xs ${item.unreadCount ? 'font-medium text-slate-700' : 'text-slate-500'}`}>{item.lastMessage || 'No messages yet'}</span>
                        <span className="mt-1 flex items-center gap-1.5">
                          <ChannelBadge label={item.channelType || item.channel} />
                          <Badge variant="outline" className="text-[10px]">{item.status}</Badge>
                        </span>
                      </span>
                    </button>
                  )
                })}
                {!items.length ? <p className="p-4 text-sm text-slate-500">{loading ? 'Loading conversations...' : 'No conversations found.'}</p> : null}
                {items.length && items.length < total ? (
                  <div className="p-3 text-center">
                    <Button variant="outline" size="sm" onClick={() => void loadMore()} disabled={loading}>Load more ({items.length} / {total})</Button>
                  </div>
                ) : null}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2"><Activity className="size-4 text-indigo-600" /> Live activity</CardTitle>
              <Button variant="outline" size="icon-sm" onClick={() => void loadActivity()} aria-label="Refresh activity"><RefreshCcw className="size-3.5" /></Button>
            </div>
            <CardDescription>Webhook events landing from Meta in realtime — messages, leads, and channel updates as they happen.</CardDescription>
          </CardHeader>
          <CardContent>
            {activity.length ? (
              <ul className="max-h-52 space-y-1.5 overflow-auto pr-1">
                {activity.map((event) => (
                  <li key={event.id} className="flex items-center gap-2 rounded-lg border border-slate-100 bg-white px-2.5 py-1.5 text-xs">
                    <span className={`size-2 shrink-0 rounded-full ${eventStatusTone(event.status)}`} aria-hidden />
                    <span className="min-w-0 flex-1 truncate font-medium text-slate-700" title={event.eventType || event.object || undefined}>{event.eventType || event.object || 'Webhook event'}</span>
                    <span className="shrink-0 text-[10px] text-slate-400">{timeAgo(event.receivedAt)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-slate-500">{liveConnected ? 'Socket connected — waiting for the first Meta webhook event.' : 'No webhook events recorded yet. They appear here the moment Meta delivers one.'}</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Canned replies</CardTitle>
            <CardDescription>Click one to drop it into the composer, or save a new snippet for this company.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {cannedReplies.length ? (
              <div className="space-y-2">
                {cannedReplies.map((reply, index) => (
                  <div key={cannedKey(reply, index)} className="flex items-start justify-between gap-2 rounded-lg border border-slate-200 p-2">
                    <button type="button" className="min-w-0 flex-1 text-left" onClick={() => insertCanned(reply)}>
                      <p className="truncate text-sm font-medium text-slate-900">{cannedTitle(reply)}</p>
                      <p className="mt-0.5 line-clamp-2 text-xs text-slate-500">{cannedBody(reply) || '(empty)'}</p>
                    </button>
                    <Button variant="outline" size="icon-sm" onClick={() => void deleteCannedReply(reply)} aria-label={`Delete ${cannedTitle(reply)}`}>
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-500">No canned replies saved yet.</p>
            )}
            <div className="space-y-2 border-t border-slate-100 pt-3">
              <Input placeholder="Canned reply title" value={cannedTitleDraft} onChange={(e) => setCannedTitleDraft(e.target.value)} />
              <Textarea rows={2} placeholder="Canned reply body" value={cannedBodyDraft} onChange={(e) => setCannedBodyDraft(e.target.value)} />
              <Button size="sm" onClick={() => void saveCannedReply()} disabled={!cannedTitleDraft.trim() || !cannedBodyDraft.trim()}>
                <Zap className="size-4" />
                Save canned reply
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="min-h-[70vh]">
        <CardHeader className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-3">
              <span className={`flex size-10 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white shadow-sm ${channelStyle(detail?.channelType || detail?.channel).avatar}`}>{detail ? initialsOf(detailName) : '?'}</span>
              <div className="min-w-0">
                <CardTitle className="truncate">{detailName}</CardTitle>
                <CardDescription className="flex flex-wrap items-center gap-1.5">
                  {typeof detail?.contact === 'object' && detail?.contact ? (
                    <span>{detail.contact.displayName || detail.contact.externalUserId || 'Contact'}</span>
                  ) : (
                    <span>Messages are loaded from the unified inbox API.</span>
                  )}
                  {detail?.channelType || detail?.channel ? <ChannelBadge label={detail.channelType || detail.channel} /> : null}
                  {detail?.externalConversationId ? <span className="font-mono text-[10px] text-slate-400">{detail.externalConversationId}</span> : null}
                </CardDescription>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {conversationPhone ? (
                <Button size="sm" variant="outline" onClick={() => { setCallEpoch((e) => e + 1); setCallOpen(true) }}>
                  <Phone className="size-4" />
                  Call
                </Button>
              ) : null}
              <Button
                size="sm"
                variant={aiHandoffPinned ? 'default' : 'outline'}
                onClick={() => void toggleAIHandoff()}
                disabled={!selectedId || handoffSaving}
                title={aiHandoffPinned ? 'AI is muted for this conversation — click to resume AI replies' : 'Pin this conversation: the AI stays silent until unpinned'}
              >
                <Sparkles className="size-4" />
                {aiHandoffPinned ? 'AI pinned' : 'AI handoff'}
              </Button>
              {['Open', 'Pending', 'Resolved', 'Archived'].map((status) => (
                <Button key={status} size="sm" variant={detail?.status === status ? 'default' : 'outline'} onClick={() => void setStatus(status)} disabled={!selectedId}>{status}</Button>
              ))}
            </div>
          </div>
          {error ? <p className="text-sm text-rose-600">{error}</p> : null}
          {attachmentUrls.length ? (
            <div className="flex flex-wrap gap-2">
              {attachmentUrls.map((url) => {
                const state = media[url]
                return (
                  <Button key={url} size="sm" variant="outline" onClick={() => void loadMedia(url)} disabled={state?.status === 'loading' || state?.status === 'ready'}>
                    <Download className="size-3.5" />
                    {state?.status === 'ready' ? 'Attachment loaded' : state?.status === 'loading' ? 'Loading…' : 'Load attachment'}
                  </Button>
                )
              })}
            </div>
          ) : null}
        </CardHeader>
        <CardContent className="flex h-[58vh] flex-col gap-3">
          <ScrollArea className="flex-1 rounded-lg border border-slate-200 bg-[#f0f2f5] p-3">
            <div className="space-y-3">
              {messages.map((msg, index) => {
                const outbound = msg.direction === 'Outbound'
                const url = attachmentUrlOf(msg)
                const state = url ? media[url] : undefined
                const type = attachmentTypeOf(msg)
                const isImage = type.includes('image') || (state?.contentType ?? '').startsWith('image/')
                const isAudio = type.includes('audio') || (state?.contentType ?? '').startsWith('audio/')
                const isVideo = type.includes('video') || (state?.contentType ?? '').startsWith('video/')
                const renderable = state?.status === 'ready' && state.dataUrl && (isImage || isAudio || isVideo)
                return (
                  <div key={msg.id || `${outbound}-${index}`} className={`flex ${outbound ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[85%] px-3.5 py-2 text-sm ${outbound ? 'msg-outbound rounded-[20px] rounded-br-md' : 'msg-inbound rounded-[20px] rounded-bl-md'}`}>
                      {msg.text || msg.templateName || msg.messageType ? <p className="whitespace-pre-wrap">{msg.text || msg.templateName || msg.messageType}</p> : null}
                      {url ? (
                        <div className="mt-2 space-y-1">
                          {renderable && state?.dataUrl ? (
                            isImage ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={state.dataUrl} alt="Message attachment" className="max-h-64 max-w-full rounded-lg" />
                            ) : isAudio ? (
                              <audio controls src={state.dataUrl} className="max-w-full" />
                            ) : (
                              <video controls src={state.dataUrl} className="max-h-64 max-w-full rounded-lg" />
                            )
                          ) : state?.status === 'error' ? (
                            <p className={`text-xs ${outbound ? 'text-indigo-100' : 'text-rose-600'}`}>Attachment could not be loaded (blocked or too large).</p>
                          ) : null}
                          <a href={url} target="_blank" rel="noreferrer noopener" className={`inline-flex items-center gap-1 text-xs underline ${outbound ? 'text-indigo-100' : 'text-slate-500'}`}>
                            Open original attachment
                          </a>
                        </div>
                      ) : null}
                      <p className={`mt-1 flex items-center gap-1 text-[10px] ${outbound ? 'text-indigo-100' : 'text-slate-400'}`}>
                        {outbound && msg.ai ? <span className="rounded-full bg-white/20 px-1.5 py-px font-bold uppercase tracking-wide">AI</span> : null}
                        <span>{msg.status}{msg.sentAt ? ` · ${msg.sentAt}` : ''}</span>
                      </p>
                    </div>
                  </div>
                )
              })}
              {!messages.length ? <p className="text-sm text-slate-500">No messages in this conversation yet.</p> : null}
            </div>
            <div ref={bottomRef} aria-hidden />
          </ScrollArea>
          <div className="space-y-2">
            {/* Messenger-style composer: pill input with a circular send button. */}
            <div className="flex items-end gap-2 rounded-[22px] border border-slate-200 bg-slate-50 px-3 py-1.5 focus-within:border-[#0084ff]/50 focus-within:bg-white">
              <Textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Aa"
                rows={1}
                className="max-h-32 min-h-9 flex-1 resize-none border-0 bg-transparent px-1 py-1.5 text-sm shadow-none focus-visible:ring-0"
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault()
                    void send()
                  }
                }}
              />
              <Button
                size="icon"
                aria-label="Send message"
                onClick={() => void send()}
                disabled={!selectedId || !message.trim() || loading}
                className="size-9 shrink-0 rounded-full bg-[#0084ff] text-white hover:bg-[#0064e0] disabled:bg-slate-200 disabled:text-slate-400"
              >
                <Send className="size-4 -scale-x-100" />
              </Button>
            </div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs text-slate-500"><Tag className="size-3.5" />{detail?.tags?.length ? detail.tags.join(', ') : 'No tags'}</div>
              <span className="text-[10px] text-slate-400">Enter to send · Shift+Enter for a new line</span>
            </div>
          </div>
        </CardContent>
      </Card>
      <CallDialog
        key={callEpoch}
        open={callOpen}
        onOpenChange={setCallOpen}
        phone={conversationPhone}
        label={conversationContact?.displayName || conversationContact?.externalUserId || null}
      />
    </div>
  )
}