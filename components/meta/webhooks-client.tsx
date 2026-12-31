'use client'

import { useCallback, useEffect, useState } from 'react'
import { RefreshCcw, RotateCcw } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { getApiErrorMessage } from '@/lib/api/client'
import { metaApi } from '@/lib/meta/client'
import type { MetaWebhookEvent } from '@/lib/types'

export function WebhooksClient() {
  const [rows, setRows] = useState<MetaWebhookEvent[]>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const load = useCallback(async () => {
    setLoading(true); setError('')
    try { const res = await metaApi.webhookEvents({ page: 1, page_size: 50 }); setRows(res.data ?? []) }
    catch (err) { setError(getApiErrorMessage(err)) } finally { setLoading(false) }
  }, [])

  useEffect(() => { const t = setTimeout(() => { void load() }, 0); return () => clearTimeout(t) }, [load])

  async function retry(event: string) {
    try { await metaApi.retryWebhookEvent({ event }); await load() } catch (err) { setError(getApiErrorMessage(err)) }
  }

  return (
    <Card><CardHeader className="flex flex-row items-start justify-between gap-3"><div><CardTitle>Webhook events</CardTitle><CardDescription>Raw signed Meta webhook deliveries with replay support.</CardDescription></div><Button variant="outline" size="icon" onClick={() => void load()} disabled={loading}><RefreshCcw className="size-4" /></Button></CardHeader>
      <CardContent className="space-y-3">
        {error ? <p className="text-sm text-rose-600">{error}</p> : null}
        <div className="overflow-auto rounded-lg border border-slate-200"><Table>
          <TableHeader><TableRow><TableHead>Event</TableHead><TableHead>Type</TableHead><TableHead>Status</TableHead><TableHead>Attempts</TableHead><TableHead>Received</TableHead><TableHead /></TableRow></TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.id}>
                <TableCell className="font-mono text-xs">{row.eventHash.slice(0, 12)}…</TableCell>
                <TableCell>{row.eventType || row.object || '—'}</TableCell>
                <TableCell><Badge variant="outline">{row.status}</Badge></TableCell>
                <TableCell>{row.attempts}</TableCell>
                <TableCell>{row.receivedAt || '—'}</TableCell>
                <TableCell>{['Received', 'Failed', 'Retrying'].includes(row.status) ? <Button size="sm" variant="outline" onClick={() => void retry(row.id)}><RotateCcw className="size-3.5" />Retry</Button> : null}</TableCell>
              </TableRow>
            ))}
            {loading && !rows.length ? Array.from({ length: 6 }).map((_, index) => (
              <TableRow key={`skeleton-${index}`} aria-hidden>
                {Array.from({ length: 6 }).map((__, col) => (
                  <TableCell key={col}><div className={`h-3.5 animate-pulse rounded-md bg-muted ${col === 0 ? 'w-24' : 'w-16'}`} /></TableCell>
                ))}
              </TableRow>
            )) : null}
            {!loading && !rows.length ? <TableRow><TableCell colSpan={6} className="text-slate-500">No webhook events found.</TableCell></TableRow> : null}
          </TableBody>
        </Table></div>
      </CardContent></Card>
  )
}
