'use client'

import { useCallback, useEffect, useState } from 'react'
import { ExternalLink, RefreshCw, Search, StickyNote } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { getApiErrorMessage, getCompanyContext } from '@/lib/api/client'
import { useCompanyContext } from '@/hooks/use-company-context'
import { movedSignals, useMetaRealtime } from '@/hooks/use-meta-realtime'
import { metaApi } from '@/lib/meta/client'
import type { MetaCallNote, MetaCallRow } from '@/lib/types'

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

/** Note links arrive comma- or newline-separated (or as an array). Render only real http(s) URLs. */
function parseLinks(links: string | string[] | null | undefined): string[] {
  const raw = Array.isArray(links) ? links.join('\n') : (links ?? '')
  return raw
    .split(/[\s,]+/)
    .map((part) => part.trim())
    .filter((part) => /^https?:\/\/\S+$/i.test(part))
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
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  /** Name of the row whose detail expansion is open. */
  const [expanded, setExpanded] = useState('')
  /** Row whose call-notes sheet is open. */
  const [notesFor, setNotesFor] = useState<MetaCallRow | null>(null)

  const load = useCallback(async (term: string, dir: string, stat: string, silent = false) => {
    if (!silent) setLoading(true)
    if (!silent) setError('')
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
      if (!silent) setError(getApiErrorMessage(err))
    } finally {
      if (!silent) setLoading(false)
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

  // Search is debounced; filter and company-context changes reload immediately.
  const companyContext = useCompanyContext()
  useEffect(() => {
    const timer = setTimeout(() => {
      void load(search, direction, status)
    }, search ? 300 : 0)
    return () => clearTimeout(timer)
  }, [load, search, direction, status, companyContext])

  // Near-realtime: reload the call log only when the watermark pulse shows call
  // activity moved for the current company — statuses update as calls land.
  useMetaRealtime({
    enabled: true,
    onChange: (changed) => {
      const ctx = getCompanyContext()
      if (ctx && !movedSignals(changed, 'calls', ctx)) return
      void load(search, direction, status, true)
    },
  })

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
        <div className="max-h-[60vh] overflow-auto rounded-lg border border-slate-200 lg:max-h-[calc(100svh-20rem)]">
          <Table>
            <TableHeader className="sticky top-0 z-10 bg-slate-50">
              <TableRow>
                <TableHead>Direction</TableHead>
                <TableHead>Numbers</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Duration</TableHead>
                <TableHead>Started</TableHead>
                <TableHead className="w-24">Notes</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => {
                const isOpen = expanded === row.name
                const contact = contactLink(row.contact)
                return (
                  <BodyRowPair
                    key={row.name}
                    row={row}
                    isOpen={isOpen}
                    contact={contact}
                    onToggle={() => setExpanded(isOpen ? '' : row.name)}
                    onOpenNotes={() => setNotesFor(row)}
                  />
                )
              })}
              {loading && !rows.length ? (
                Array.from({ length: 6 }).map((_, index) => (
                  <TableRow key={index} aria-hidden>
                    {Array.from({ length: 6 }).map((__, col) => (
                      <TableCell key={col}>
                        <div className={`h-3.5 animate-pulse rounded-md bg-muted ${col === 0 ? 'w-28' : 'w-20'}`} />
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              ) : null}
              {!loading && !rows.length ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-slate-500">
                    No calls found.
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
      <CallNotesSheet call={notesFor} onClose={() => setNotesFor(null)} />
    </Card>
  )
}

function BodyRowPair({
  row,
  isOpen,
  contact,
  onToggle,
  onOpenNotes,
}: {
  row: MetaCallRow
  isOpen: boolean
  contact: { href: string; label: string } | null
  onToggle: () => void
  onOpenNotes: () => void
}) {
  const recording = (row.recording_url ?? '').trim()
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
        <TableCell>
          <div className="flex items-center gap-1">
            {recording ? (
              <a
                href={recording}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-xs font-medium text-indigo-600 hover:bg-indigo-50"
                onClick={(event) => event.stopPropagation()}
              >
                <ExternalLink className="size-3.5" />
                Recording
              </a>
            ) : null}
            <Button
              variant="outline"
              size="sm"
              className="h-7 px-2 text-xs"
              onClick={(event) => {
                event.stopPropagation()
                onOpenNotes()
              }}
              aria-label={`Notes for call ${row.call_id || row.name}`}
            >
              <StickyNote className="size-3.5" />
              Notes
            </Button>
          </div>
        </TableCell>
      </TableRow>
      {isOpen ? (
        <TableRow className="hover:bg-transparent">
          <TableCell colSpan={6} className="bg-slate-50">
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

/** Local optimistic wrapper: `pending` notes have not been confirmed by the ERP yet. */
type NoteItem = MetaCallNote & { pending?: boolean }

/** Per-call notes drawer: lists notes for the open call and appends new ones optimistically. */
function CallNotesSheet({ call, onClose }: { call: MetaCallRow | null; onClose: () => void }) {
  const open = Boolean(call)
  const callId = (call?.call_id ?? '').trim()
  const [items, setItems] = useState<NoteItem[]>([])
  const [body, setBody] = useState('')
  const [links, setLinks] = useState('')
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const loadNotes = useCallback(async (id: string) => {
    setLoading(true)
    setError('')
    try {
      const res = await metaApi.callNotes({ call_id: id, page: 1, page_size: 25 })
      setItems(res.data ?? [])
    } catch (err) {
      setItems([])
      setError(getApiErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])

  // Reset the composer and reload whenever a different call is opened.
  useEffect(() => {
    if (!open || !callId) return
    const timer = setTimeout(() => {
      setBody('')
      setLinks('')
      void loadNotes(callId)
    }, 0)
    return () => clearTimeout(timer)
  }, [open, callId, loadNotes])

  async function saveNote() {
    const text = body.trim()
    const linkText = links.trim()
    if (!text || !callId || saving) return

    const tempId = `pending-${Date.now()}`
    setItems((prev) => [{ name: tempId, call_id: callId, body: text, links: linkText || null, pending: true }, ...prev])
    setSaving(true)
    setError('')
    try {
      const res = await metaApi.saveCallNote({
        call_id: callId,
        body: text,
        ...(linkText ? { links: linkText } : {}),
      })
      setItems((prev) => prev.map((item) => (item.name === tempId ? { ...item, name: res.name || tempId, pending: false } : item)))
      setBody('')
      setLinks('')
    } catch (err) {
      // Revert the optimistic row and keep the draft so the user can retry.
      setItems((prev) => prev.filter((item) => item.name !== tempId))
      setError(getApiErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Sheet open={open} onOpenChange={(next) => { if (!next) onClose() }}>
      <SheetContent side="right" className="w-full gap-0 sm:max-w-md">
        <SheetHeader>
          <SheetTitle>Call notes</SheetTitle>
          <SheetDescription className="font-mono">
            {callId || call?.name || '—'}
          </SheetDescription>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto px-4">
          {error ? <p className="mb-2 text-sm text-rose-600">{error}</p> : null}
          {loading ? <p className="py-2 text-sm text-slate-500">Loading notes...</p> : null}
          {!loading && !items.length ? <p className="py-2 text-sm text-slate-500">No notes yet.</p> : null}
          <ul className="space-y-2">
            {items.map((item) => {
              const noteLinks = parseLinks(item.links)
              return (
                <li key={item.name} className="rounded-lg border border-slate-200 bg-white p-3 text-sm">
                  <p className="whitespace-pre-wrap text-slate-900">{item.body}</p>
                  {noteLinks.length ? (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {noteLinks.map((href) => (
                        <a
                          key={href}
                          href={href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-indigo-600 underline underline-offset-2"
                        >
                          <ExternalLink className="size-3" />
                          {href}
                        </a>
                      ))}
                    </div>
                  ) : null}
                  <p className="mt-2 text-[11px] text-slate-500">
                    {item.pending ? 'Saving...' : [item.created_by, item.created_at].filter(Boolean).join(' · ') || '—'}
                  </p>
                </li>
              )
            })}
          </ul>
        </div>
        <SheetFooter className="gap-2 border-t border-slate-100">
          <label className="sr-only" htmlFor="call-note-body">Note</label>
          <Textarea
            id="call-note-body"
            value={body}
            onChange={(event) => setBody(event.target.value)}
            placeholder="Note for this call"
            rows={3}
            maxLength={4000}
            disabled={saving}
          />
          <label className="sr-only" htmlFor="call-note-links">Links</label>
          <Input
            id="call-note-links"
            value={links}
            onChange={(event) => setLinks(event.target.value)}
            placeholder="Optional links (comma or newline separated)"
            disabled={saving}
          />
          <div className="flex justify-end">
            <Button size="sm" onClick={() => void saveNote()} disabled={saving || !body.trim() || !callId}>
              {saving ? 'Saving...' : 'Save note'}
            </Button>
          </div>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}