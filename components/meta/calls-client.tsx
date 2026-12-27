'use client'

import { useCallback, useEffect, useState } from 'react'
import { RefreshCw, Search } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { getApiErrorMessage } from '@/lib/api/client'
import { metaApi } from '@/lib/meta/client'
import type { MetaCallRow } from '@/lib/types'

const PAGE_SIZE = 25

const DIRECTIONS = ['inbound', 'outbound']
const STATUSES = ['ringing', 'answered', 'ended', 'missed', 'failed']

/** Tone map mirroring the templates/leads badge styling. */
const DIRECTION_TONE: Record<string, string> = {
  inbound: 'bg-sky-50 text-sky-700',
  outbound: 'bg-indigo-50 text-indigo-700',
}

const STATUS_TONE: Record<string, string> = {
  ringing: 'bg-sky-50 text-sky-700',
  answered: 'bg-emerald-50 text-emerald-700',
  ended: 'bg-slate-100 text-slate-700',
  missed: 'bg-amber-50 text-amber-700',
  failed: 'bg-rose-50 text-rose-700',
}

function toneOf(map: Record<string, string>, value: string, fallback: string): string {
  return map[(value ?? '').trim().toLowerCase()] ?? fallback
}

/** Seconds -> mm:ss. */
function formatDuration(seconds: number | null | undefined): string {
  const total = Number(seconds ?? 0)
  if (!Number.isFinite(total) || total <= 0) return '—'
  const mins = Math.floor(total / 60)
  const secs = Math.floor(total % 60)
  return `${mins}:${String(secs).padStart(2, '0')}`
}

/** Contact may be a phone number, a CRM id, or empty — link it when it is dialable. */
function contactLink(contact: string | null | undefined): { href: string; label: string } | null {
  const value = (contact ?? '').trim()
  if (!value) return null
  const dialable = value.replace(/[\s()-]/g, '')
  if (/^\+?\d{6,}$/.test(dialable)) return { href: `tel:${dialable}`, label: value }
  return null
}

export function CallsClient() {
  const [rows, setRows] = useState<MetaCallRow[]>([])
  const [search, setSearch] = useState('')
  const [direction, setDirection] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  /** Name of the row whose detail expansion is open. */
  const [expanded, setExpanded] = useState('')

  const load = useCallback(async (term: string, dir: string, stat: string) => {
    setLoading(true)
    setError('')
    try {
      const res = await metaApi.listCalls({
        page: 1,
        page_size: PAGE_SIZE,
        search: term || undefined,
        direction: dir || undefined,
        status: stat || undefined,
      })
      const data = res.data ?? []
      setRows(data)
      setPage(1)
      setTotal(res.meta?.total ?? data.length)
      setExpanded('')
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
      const res = await metaApi.listCalls({
        page: next,
        page_size: PAGE_SIZE,
        search: search || undefined,
        direction: direction || undefined,
        status: status || undefined,
      })
      setRows((prev) => [...prev, ...(res.data ?? [])])
      setPage(next)
      setTotal(res.meta?.total ?? 0)
    } catch (err) {
      setError(getApiErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [page, search, direction, status])

  // Search is debounced; filter changes reload immediately.
  useEffect(() => {
    const timer = setTimeout(() => {
      void load(search, direction, status)
    }, search ? 300 : 0)
    return () => clearTimeout(timer)
  }, [load, search, direction, status])

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle>Call log</CardTitle>
          <CardDescription>Inbound and outbound calls with direction, status, duration, and error detail.</CardDescription>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-56">
            <Search className="absolute left-2.5 top-2 size-4 text-slate-400" />
            <Input className="pl-8" placeholder="Search calls" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <select
            className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-sm"
            value={direction}
            onChange={(e) => setDirection(e.target.value)}
            aria-label="Filter by direction"
          >
            <option value="">All directions</option>
            {DIRECTIONS.map((option) => (
              <option key={option} value={option}>{option}</option>
            ))}
          </select>
          <select
            className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-sm"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            aria-label="Filter by status"
          >
            <option value="">All statuses</option>
            {STATUSES.map((option) => (
              <option key={option} value={option}>{option}</option>
            ))}
          </select>
          <Button
            variant="outline"
            size="icon"
            onClick={() => void load(search, direction, status)}
            disabled={loading}
            aria-label="Refresh call log"
          >
            <RefreshCw className={loading ? 'size-4 animate-spin' : 'size-4'} />
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {error ? <p className="text-sm text-rose-600">{error}</p> : null}
        <div className="overflow-auto rounded-lg border border-slate-200">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Direction</TableHead>
                <TableHead>Numbers</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Duration</TableHead>
                <TableHead>Started</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => {
                const isOpen = expanded === row.name
                const contact = contactLink(row.contact)
                return (
                  <BodyRowPair key={row.name} row={row} isOpen={isOpen} contact={contact} onToggle={() => setExpanded(isOpen ? '' : row.name)} />
                )
              })}
              {!rows.length ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-slate-500">
                    {loading ? 'Loading...' : 'No calls found.'}
                  </TableCell>
                </TableRow>
              ) : null}
            </TableBody>
          </Table>
        </div>
        {rows.length && rows.length < total ? (
          <div className="text-center">
            <Button variant="outline" size="sm" onClick={() => void loadMore()} disabled={loading}>
              Load more ({rows.length} / {total})
            </Button>
          </div>
        ) : null}
      </CardContent>
    </Card>
  )
}

function BodyRowPair({
  row,
  isOpen,
  contact,
  onToggle,
}: {
  row: MetaCallRow
  isOpen: boolean
  contact: { href: string; label: string } | null
  onToggle: () => void
}) {
  return (
    <>
      <TableRow
        className="cursor-pointer"
        onClick={onToggle}
        tabIndex={0}
        aria-expanded={isOpen}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            onToggle()
          }
        }}
      >
        <TableCell>
          <Badge variant="outline" className={toneOf(DIRECTION_TONE, row.direction, 'bg-slate-100 text-slate-700')}>
            {row.direction || '—'}
          </Badge>
        </TableCell>
        <TableCell className="font-mono text-xs">
          {row.from_number || '—'} <span className="text-slate-400">→</span> {row.to_number || '—'}
        </TableCell>
        <TableCell>
          <Badge variant="outline" className={toneOf(STATUS_TONE, row.status, 'bg-slate-100 text-slate-700')}>
            {row.status || '—'}
          </Badge>
        </TableCell>
        <TableCell>{formatDuration(row.duration_seconds)}</TableCell>
        <TableCell className="text-xs text-slate-500">{row.started_at || '—'}</TableCell>
      </TableRow>
      {isOpen ? (
        <TableRow className="hover:bg-transparent">
          <TableCell colSpan={5} className="bg-slate-50">
            <dl className="grid gap-1 text-xs sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <dt className="font-semibold text-slate-500">Call ID</dt>
                <dd className="font-mono text-slate-900">{row.call_id || '—'}</dd>
              </div>
              <div>
                <dt className="font-semibold text-slate-500">Channel</dt>
                <dd className="text-slate-900">{row.channel || '—'}</dd>
              </div>
              <div>
                <dt className="font-semibold text-slate-500">Contact</dt>
                <dd className="text-slate-900">
                  {contact ? (
                    <a href={contact.href} className="text-indigo-600 underline underline-offset-2">
                      {contact.label}
                    </a>
                  ) : (
                    (row.contact ?? '—')
                  )}
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-slate-500">Ended</dt>
                <dd className="text-slate-900">{row.ended_at || '—'}</dd>
              </div>
              {row.error_message ? (
                <div className="sm:col-span-2 lg:col-span-4">
                  <dt className="font-semibold text-rose-600">Error</dt>
                  <dd className="text-rose-600">{row.error_message}</dd>
                </div>
              ) : null}
            </dl>
          </TableCell>
        </TableRow>
      ) : null}
    </>
  )
}