'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { MessagesSquare, Newspaper, RefreshCw, Search } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { metaApi } from '@/lib/meta/client'
import type { MetaChannel, MetaInteraction } from '@/lib/types'

const TYPE_FILTERS: Array<{ id: string; label: string }> = [
  { id: '', label: 'All' },
  { id: 'Post', label: 'Posts' },
  { id: 'Comment', label: 'Comments' },
  { id: 'Subscription', label: 'Subscriptions' },
  { id: 'Other', label: 'Other' },
]

function channelLabel(channels: MetaChannel[], id?: string) {
  const channel = channels.find((item) => item.id === id)
  return channel?.name || id || '—'
}

function when(value?: string) {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString()
}

/** Page feed posts, comments and other non-conversation activity for one company. */
export function FeedTab({ company, channels }: { company: string; channels: MetaChannel[] }) {
  const [rows, setRows] = useState<MetaInteraction[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [typeFilter, setTypeFilter] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [reload, setReload] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const timer = setTimeout(() => { setSearch(searchInput.trim()); setPage(1) }, 400)
    return () => clearTimeout(timer)
  }, [searchInput])

  const loadPage = useCallback(async (nextPage: number) => {
    setLoading(true)
    setError(null)
    try {
      const result = await metaApi.interactions({
        company: company || undefined,
        event_type: typeFilter || undefined,
        search: search || undefined,
        page: nextPage,
        page_size: 50,
      })
      const data = result?.data ?? []
      setRows((current) => (nextPage === 1 ? data : [...current, ...data]))
      setTotal(Number(result?.total ?? data.length))
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : 'Request failed')
    } finally {
      setLoading(false)
    }
  }, [company, typeFilter, search])

  useEffect(() => {
    // `reload` in deps is the refresh trigger: bumping it re-runs the loader.
    const timer = setTimeout(() => { void loadPage(page) }, 0)
    return () => clearTimeout(timer)
  }, [loadPage, page, reload])

  const shown = useMemo(() => rows.length, [rows])

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap gap-1">
          {TYPE_FILTERS.map((filter) => (
            <Button
              key={filter.id || 'all'}
              size="sm"
              variant={typeFilter === filter.id ? 'default' : 'outline'}
              onClick={() => { setTypeFilter(filter.id); setPage(1) }}
            >
              {filter.label}
            </Button>
          ))}
        </div>
        <div className="relative ml-auto w-full sm:w-64">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <Input
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Search feed activity"
            className="pl-8"
          />
        </div>
        <Button size="sm" variant="outline" onClick={() => { setPage(1); setReload((current) => current + 1) }} disabled={loading}>
          <RefreshCw className={loading ? 'size-4 animate-spin' : 'size-4'} />
          {shown ? `${shown} of ${total}` : 'Refresh'}
        </Button>
      </div>

      {error ? <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-700">{error}</div> : null}

      {!loading && !rows.length ? (
        <div className="rounded-lg border border-dashed border-slate-300 px-4 py-10 text-center text-sm text-slate-500">
          <Newspaper className="mx-auto mb-2 size-6 text-slate-400" />
          No feed activity yet for this company. Run “Sync history” on a Facebook Page or Instagram channel in Setup to import posts and comments.
        </div>
      ) : null}

      <ul className="space-y-2">
        {rows.map((row) => (
          <li key={row.name} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={row.event_type === 'Post' ? 'default' : 'secondary'}>
                {row.event_type === 'Post' ? <Newspaper className="size-3" /> : <MessagesSquare className="size-3" />}
                {row.event_type}
              </Badge>
              <span className="font-medium text-slate-900">{row.sender_name || row.sender_contact || 'Unknown sender'}</span>
              <span className="text-xs text-slate-500">{channelLabel(channels, row.channel)}</span>
              <span className="ml-auto text-xs text-slate-400">{when(row.received_at)}</span>
            </div>
            {row.message_text ? <p className="mt-1 whitespace-pre-wrap break-words text-slate-700">{row.message_text}</p> : null}
            <div className="mt-1 flex flex-wrap gap-2 text-[11px] text-slate-400">
              {row.crm_lead ? <span>Lead: {row.crm_lead}</span> : null}
              {row.status ? <span>Status: {row.status}</span> : null}
              {row.external_event_id ? <span>ID: {row.external_event_id}</span> : null}
            </div>
          </li>
        ))}
      </ul>

      {rows.length < total ? (
        <div className="flex justify-center">
          <Button variant="outline" size="sm" onClick={() => setPage((current) => current + 1)} disabled={loading}>
            Load more ({total - rows.length} remaining)
          </Button>
        </div>
      ) : null}
    </div>
  )
}