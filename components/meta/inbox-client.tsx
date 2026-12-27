'use client'

import { useCallback, useEffect, useState } from 'react'
import { RefreshCcw, Send, Tag } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Textarea } from '@/components/ui/textarea'
import { metaApi } from '@/lib/meta/client'
import { getApiErrorMessage } from '@/lib/api/client'
import type { MetaConversation, MetaMessage } from '@/lib/types'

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

  const load = useCallback(async (term: string) => {
    setLoading(true)
    setError('')
    try {
      const res = await metaApi.inboxConversations({ page: 1, page_size: 50, search: term || undefined })
      const rows = res.data ?? []
      setItems(rows)
      setPage(1)
      setTotal(res.meta?.total ?? rows.length)
      setSelectedId((current) => (current && rows.some((row) => row.id === current) ? current : rows[0]?.id ?? ''))
    } catch (err) {
      setError(getApiErrorMessage(err))
    } finally {
      setLoading(false)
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

  const loadDetail = useCallback(async (id: string) => {
    if (!id) { setDetail(null); return }
    try {
      const res = await metaApi.inboxConversation({ conversation: id, page: 1, page_size: 100 })
      setDetail(res)
    } catch (err) {
      setError(getApiErrorMessage(err))
    }
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => { void load(search) }, 300)
    return () => clearTimeout(timer)
  }, [load, search])

  useEffect(() => {
    const timer = setTimeout(() => { void loadDetail(selectedId) }, 0)
    return () => clearTimeout(timer)
  }, [selectedId, loadDetail])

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

  const messages = detail?.messages?.data ?? []

  return (
    <div className="grid gap-4 lg:grid-cols-[340px_minmax(0,1fr)]">
      <Card className="min-h-[70vh]">
        <CardHeader className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div><CardTitle>Conversations</CardTitle><CardDescription>Unified WhatsApp, Messenger, Instagram, and Lead Ads threads.</CardDescription></div>
            <Button variant="outline" size="icon" onClick={() => void load(search)} disabled={loading}><RefreshCcw className="size-4" /></Button>
          </div>
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search message or conversation..." />
        </CardHeader>
        <CardContent className="p-0">
          <ScrollArea className="h-[58vh]">
            <div className="divide-y divide-slate-100">
              {items.map((item) => (
                <button key={item.id} className={`w-full px-4 py-3 text-left hover:bg-slate-50 ${selectedId === item.id ? 'bg-indigo-50/70' : ''}`} onClick={() => setSelectedId(item.id)}>
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-sm font-semibold text-slate-900">{item.externalConversationId || item.conversationKey}</p>
                    <Badge variant="outline">{item.status}</Badge>
                  </div>
                  <p className="mt-1 truncate text-xs text-slate-500">{item.lastMessage || 'No messages yet'}</p>
                  <p className="mt-1 text-[11px] text-slate-400">{item.channelType || item.channel} {item.lastMessageAt ? `· ${item.lastMessageAt}` : ''}</p>
                </button>
              ))}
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

      <Card className="min-h-[70vh]">
        <CardHeader className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>{detail?.externalConversationId || 'Select a conversation'}</CardTitle>
              <CardDescription>{typeof detail?.contact === 'object' && detail?.contact ? `${detail.contact.displayName || detail.contact.externalUserId || 'Contact'} · ${detail.channelType || ''}` : 'Messages are loaded from the unified inbox API.'}</CardDescription>
            </div>
            <div className="flex flex-wrap gap-2">
              {['Open', 'Pending', 'Resolved', 'Archived'].map((status) => (
                <Button key={status} size="sm" variant={detail?.status === status ? 'default' : 'outline'} onClick={() => void setStatus(status)} disabled={!selectedId}>{status}</Button>
              ))}
            </div>
          </div>
          {error ? <p className="text-sm text-rose-600">{error}</p> : null}
        </CardHeader>
        <CardContent className="flex h-[58vh] flex-col gap-3">
          <ScrollArea className="flex-1 rounded-lg border border-slate-200 bg-slate-50 p-3">
            <div className="space-y-3">
              {messages.map((msg) => {
                const outbound = msg.direction === 'Outbound'
                return (
                  <div key={msg.id} className={`flex ${outbound ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${outbound ? 'bg-indigo-600 text-white' : 'bg-white text-slate-900 ring-1 ring-slate-200'}`}>
                      <p className="whitespace-pre-wrap">{msg.text || msg.templateName || msg.messageType}</p>
                      <p className={`mt-1 text-[10px] ${outbound ? 'text-indigo-100' : 'text-slate-400'}`}>{msg.status} {msg.sentAt ? `· ${msg.sentAt}` : ''}</p>
                    </div>
                  </div>
                )
              })}
              {!messages.length ? <p className="text-sm text-slate-500">No messages in this conversation yet.</p> : null}
            </div>
          </ScrollArea>
          <div className="space-y-2">
            <Textarea value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Reply to this conversation..." rows={3} />
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs text-slate-500"><Tag className="size-3.5" />{detail?.tags?.length ? detail.tags.join(', ') : 'No tags'}</div>
              <Button onClick={() => void send()} disabled={!selectedId || !message.trim() || loading}><Send className="size-4" />Send</Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
