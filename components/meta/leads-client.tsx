'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { ArrowRight, RefreshCw, Search, Target, UserRound } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { getApiErrorMessage, getCompanyContext } from '@/lib/api/client'
import { useCompanyContext } from '@/hooks/use-company-context'
import { movedSignals, useMetaRealtime } from '@/hooks/use-meta-realtime'
import { metaApi } from '@/lib/meta/client'
import { META_LEAD_STAGES, type MetaLeadAnalytics, type MetaLeadStage, type MetaLeadEvent } from '@/lib/types'

const STAGES: MetaLeadStage[] = [...META_LEAD_STAGES]

const STAGE_TONE: Record<MetaLeadStage, string> = {
  New: 'bg-slate-100 text-slate-700',
  Engaged: 'bg-sky-50 text-sky-700',
  Qualified: 'bg-amber-50 text-amber-700',
  Won: 'bg-emerald-50 text-emerald-700',
  Lost: 'bg-rose-50 text-rose-700',
}

function normalizeStage(value: string | null | undefined): MetaLeadStage {
  const stage = (value ?? '').trim()
  return (STAGES as string[]).includes(stage) ? (stage as MetaLeadStage) : 'New'
}

function nextStage(stage: MetaLeadStage): MetaLeadStage {
  const index = STAGES.indexOf(stage)
  if (index < 0) return 'Engaged'
  // Linear pipeline: New -> Engaged -> Qualified -> Won. Lost is set explicitly.
  if (stage === 'Won' || stage === 'Lost') return stage
  return STAGES[Math.min(index + 1, STAGES.indexOf('Won'))]
}

export function LeadsClient({ currentUserId }: { currentUserId?: string }) {
  const [rows, setRows] = useState<MetaLeadEvent[]>([])
  const [analytics, setAnalytics] = useState<MetaLeadAnalytics | null>(null)
  const [search, setSearch] = useState('')
  const [onlyMine, setOnlyMine] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  /** Optimistic stage overrides keyed by lead event name. */
  const [overrides, setOverrides] = useState<Record<string, MetaLeadStage>>({})
  const [moving, setMoving] = useState<string>('')

  const load = useCallback(async (term: string, mine: boolean, silent = false) => {
    if (!silent) setLoading(true)
    if (!silent) setError('')
    try {
      const res = await metaApi.leads({
        page: 1,
        page_size: 100,
        search: term || undefined,
        assigned_to: mine && currentUserId ? currentUserId : undefined,
      })
      setRows(res.data ?? [])
    } catch (err) {
      if (!silent) setError(getApiErrorMessage(err))
    } finally {
      if (!silent) setLoading(false)
    }
  }, [currentUserId])

  const loadAnalytics = useCallback(async () => {
    try {
      setAnalytics(await metaApi.leadAnalytics({}))
    } catch {
      // Analytics is a summary; a failure here must not block the board.
      setAnalytics(null)
    }
  }, [])

  // Reload whenever the company context changes as well as on filter edits.
  const companyContext = useCompanyContext()
  useEffect(() => {
    const timer = setTimeout(() => {
      void load(search, onlyMine)
    }, search ? 300 : 0)
    return () => clearTimeout(timer)
  }, [load, search, onlyMine, companyContext])

  useEffect(() => {
    const timer = setTimeout(() => { void loadAnalytics() }, 0)
    return () => clearTimeout(timer)
  }, [loadAnalytics])

  // Near-realtime: the board refreshes only when the watermark pulse shows new
  // lead activity for the current company.
  useMetaRealtime({
    enabled: true,
    onChange: (changed) => {
      const ctx = getCompanyContext()
      if (ctx && !movedSignals(changed, 'leadEvents', ctx)) return
      void load(search, onlyMine, true)
      void loadAnalytics()
    },
  })

  const stageOf = useCallback(
    (row: MetaLeadEvent): MetaLeadStage => overrides[row.name] ?? normalizeStage(row.stage),
    [overrides],
  )

  const columns = useMemo(() => {
    const grouped: Record<MetaLeadStage, MetaLeadEvent[]> = { New: [], Engaged: [], Qualified: [], Won: [], Lost: [] }
    for (const row of rows) grouped[stageOf(row)].push(row)
    return grouped
  }, [rows, stageOf])

  const serverCounts = useMemo(() => {
    const counts: Record<string, number> = {}
    for (const entry of analytics?.by_stage ?? []) counts[(entry.stage || '').trim()] = Number(entry.count ?? 0)
    return counts
  }, [analytics])

  async function move(row: MetaLeadEvent, stage: MetaLeadStage) {
    const current = stageOf(row)
    if (current === stage) return

    const previous = overrides[row.name]
    setOverrides((prev) => ({ ...prev, [row.name]: stage }))
    setMoving(row.name)
    setError('')

    try {
      await metaApi.moveLeadStage({ lead: row.name, stage })
      await loadAnalytics()
    } catch (err) {
      setOverrides((prev) => {
        const next = { ...prev }
        if (previous === undefined) delete next[row.name]
        else next[row.name] = previous
        return next
      })
      setError(getApiErrorMessage(err))
    } finally {
      setMoving('')
    }
  }

  const total = analytics?.total ?? rows.length
  const conversionRate = analytics?.conversion_rate

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Lead stage board</CardTitle>
            <CardDescription>Click a lead to advance it, or pick a stage explicitly. Changes are optimistic and revert if the backend rejects them.</CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-2.5 top-2.5 size-4 text-slate-400" />
              <Input className="pl-8" placeholder="Search lead, form, campaign" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            {currentUserId ? (
              <Button
                variant={onlyMine ? 'default' : 'outline'}
                aria-pressed={onlyMine}
                onClick={() => setOnlyMine((prev) => !prev)}
              >
                <UserRound className="size-4" />
                Only mine
              </Button>
            ) : null}
            <Button
              variant="outline"
              onClick={() => {
                void load(search, onlyMine)
                void loadAnalytics()
              }}
              disabled={loading}
            >
              <RefreshCw className={loading ? 'size-4 animate-spin' : 'size-4'} />
              Refresh
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
            <SummaryTile label="Total leads" value={String(total)} />
            <SummaryTile
              label="Conversion rate"
              value={conversionRate === undefined || conversionRate === null ? '—' : `${Math.round(Number(conversionRate) * 100)}%`}
            />
            {STAGES.map((stage) => (
              <SummaryTile key={stage} label={stage} value={String(serverCounts[stage] ?? columns[stage].length)} />
            ))}
          </div>
          {error ? <p className="text-sm text-rose-600">{error}</p> : null}
        </CardContent>
      </Card>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {STAGES.map((stage) => (
          <Card key={stage}>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-sm">{stage}</CardTitle>
                <Badge variant="outline" className={STAGE_TONE[stage]}>{columns[stage].length}</Badge>
              </div>
              <CardDescription className="text-xs">{stage === 'Lost' ? 'Closed without conversion' : 'Tap a card to move it'}</CardDescription>
            </CardHeader>
            <CardContent className="max-h-[45vh] space-y-2 overflow-y-auto lg:max-h-[calc(100svh-24rem)]">
              {loading && !columns[stage].length ? (
                <div className="space-y-2" aria-hidden>
                  {[0, 1, 2].map((item) => (
                    <div key={item} className="rounded-lg border border-slate-200 bg-white p-2">
                      <div className="h-3.5 w-2/3 animate-pulse rounded-md bg-muted" />
                      <div className="mt-2 h-3 w-1/2 animate-pulse rounded-md bg-muted" />
                    </div>
                  ))}
                </div>
              ) : null}
              {!loading && !columns[stage].length ? <p className="text-xs text-slate-400">No leads</p> : null}
              {columns[stage].map((row) => (
                <div key={row.name} className="rounded-lg border border-slate-200 bg-white p-2">
                  <button
                    type="button"
                    className="w-full text-left"
                    onClick={() => void move(row, nextStage(stage))}
                    disabled={moving === row.name || stage === 'Won' || stage === 'Lost'}
                    title={stage === 'Won' || stage === 'Lost' ? 'Terminal stage — pick a target below' : `Move to ${nextStage(stage)}`}
                  >
                    <p className="truncate text-sm font-semibold text-slate-900">{row.meta_lead_id || row.name}</p>
                    <p className="mt-0.5 truncate text-xs text-slate-500">{row.channel || 'channel —'}{row.assigned_to ? ` · ${row.assigned_to}` : ''}</p>
                    <p className="mt-1 flex items-center gap-1 text-[11px] text-slate-400">
                      <Target className="size-3" />
                      {row.form_id || '—'} / {row.campaign_id || '—'}
                      {stage !== 'Won' && stage !== 'Lost' ? <ArrowRight className="size-3" /> : null}
                      {stage !== 'Won' && stage !== 'Lost' ? <span>{nextStage(stage)}</span> : null}
                    </p>
                  </button>
                  <div className="mt-2 flex items-center gap-2">
                    <select
                      className="h-7 w-full rounded-md border border-slate-200 bg-white px-2 text-xs"
                      value={stageOf(row)}
                      disabled={moving === row.name}
                      onChange={(e) => void move(row, e.target.value as MetaLeadStage)}
                      aria-label={`Stage for ${row.meta_lead_id || row.name}`}
                    >
                      {STAGES.map((option) => (
                        <option key={option} value={option}>{option}</option>
                      ))}
                    </select>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}

function SummaryTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
      <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">{label}</p>
      <p className="mt-1 text-lg font-extrabold text-slate-950">{value}</p>
    </div>
  )
}