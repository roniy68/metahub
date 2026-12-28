'use client'

import { useCallback, useEffect, useMemo, useState, useTransition } from 'react'
import { Megaphone, Pause, Play, RefreshCw } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { metaApi } from '@/lib/meta/client'
import type { AdsCampaign } from '@/lib/types'

const PAGE_SIZE = 25
const CAMPAIGN_STATUSES = ['draft', 'active', 'paused'] as const
const OBJECTIVE_OPTIONS = [
  'OUTCOME_SALES',
  'OUTCOME_TRAFFIC',
  'OUTCOME_ENGAGEMENT',
  'OUTCOME_AWARENESS',
  'OUTCOME_LEADS',
  'OUTCOME_APP_PROMOTION',
]

type CampaignForm = { campaign_id: string; objective: string; name: string; status: string; daily_budget: string; currency: string }

function err(error: unknown) { return error instanceof Error ? error.message : 'Request failed' }

function statusBadge(status?: string | null) {
  const value = (status || '').toLowerCase()
  if (value === 'active') return <Badge className="bg-emerald-50 text-emerald-700">Active</Badge>
  if (value === 'paused') return <Badge className="bg-amber-50 text-amber-700">Paused</Badge>
  return <Badge variant="outline">{status || 'Draft'}</Badge>
}

function formatMetric(value: unknown) {
  if (value === null || value === undefined || value === '') return '—'
  if (typeof value === 'number') return value.toLocaleString()
  const text = String(value)
  return /^-?\d+(\.\d+)?$/.test(text) ? Number(text).toLocaleString() : text
}

function InsightsPreview({ insights }: { insights?: Record<string, unknown> | null }) {
  if (!insights || typeof insights !== 'object') return <span className="text-xs text-slate-400">—</span>
  const entries = Object.entries(insights).filter(([, value]) => value !== null && typeof value !== 'object').slice(0, 4)
  if (!entries.length) return <span className="text-xs text-slate-400">—</span>
  return (
    <div className="flex flex-wrap gap-1">
      {entries.map(([key, value]) => (
        <span key={key} className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-600">
          {key.replace(/[_-]+/g, ' ')}: {formatMetric(value)}
        </span>
      ))}
    </div>
  )
}

/** P-G ads parity surface: campaign list (search/status/pagination), draft campaign
 * create/edit, pause/resume/activate, inline insights. Backed by
 * workshop.api.meta_ads.* via same-origin BFF routes. */
export function AdsManager({ company }: { company: string }) {
  const [rows, setRows] = useState<AdsCampaign[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, startBusy] = useTransition()
  const [form, setForm] = useState<CampaignForm>({ campaign_id: '', objective: 'OUTCOME_SALES', name: '', status: 'draft', daily_budget: '', currency: 'BDT' })

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await metaApi.adsCampaigns({
        company: company || undefined,
        page,
        page_size: PAGE_SIZE,
        search: search || undefined,
        status: statusFilter || undefined,
      })
      setRows(res?.data ?? [])
      setTotal(res?.meta?.total ?? 0)
    } catch (e) {
      setError(err(e))
      setRows([])
      setTotal(0)
    } finally {
      setLoading(false)
    }
  }, [company, page, search, statusFilter])

  // Debounce search input into the applied search term.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput.trim())
      setPage(1)
    }, 300)
    return () => window.clearTimeout(timer)
  }, [searchInput])

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void load() }, [load])

  const pageCount = useMemo(() => Math.max(1, Math.ceil(total / PAGE_SIZE)), [total])

  function run(fn: () => Promise<void>) {
    startBusy(async () => { setError(null); setNotice(null); try { await fn() } catch (e) { setError(err(e)) } })
  }

  function saveCampaign() {
    run(async () => {
      await metaApi.saveCampaign({
        company: company || undefined,
        campaign_id: form.campaign_id || undefined,
        objective: form.objective,
        name: form.name.trim(),
        status: form.status,
        daily_budget: form.daily_budget,
        currency: form.currency || undefined,
      })
      setNotice(form.campaign_id ? 'Campaign updated.' : 'Campaign saved.')
      setForm({ campaign_id: '', objective: 'OUTCOME_SALES', name: '', status: 'draft', daily_budget: '', currency: 'BDT' })
      await load()
    })
  }

  function setStatus(campaign: AdsCampaign, next: string) {
    run(async () => {
      await metaApi.updateCampaignStatus({ company: company || undefined, campaign_id: campaign.campaign_id, status: next })
      setNotice(`Campaign status set to ${next}.`)
      await load()
    })
  }

  function editCampaign(campaign: AdsCampaign) {
    setForm({
      campaign_id: campaign.campaign_id || '',
      objective: campaign.objective || 'OUTCOME_SALES',
      name: campaign.name || '',
      status: (campaign.status || 'draft').toLowerCase(),
      daily_budget: campaign.daily_budget === null || campaign.daily_budget === undefined ? '' : String(campaign.daily_budget),
      currency: campaign.currency || 'BDT',
    })
  }

  return (
    <div className="space-y-4">
      {error ? <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div> : null}
      {notice ? <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{notice}</div> : null}

      <Card>
        <CardHeader>
          <CardTitle>Ad campaigns</CardTitle>
          <CardDescription>Full campaign management via the Meta ads contract: list, filter, create, pause/resume.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-end gap-2">
            <div className="min-w-48 flex-1 space-y-1">
              <Label htmlFor="ads-search" className="text-xs text-slate-500">Search</Label>
              <Input id="ads-search" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} placeholder="Campaign name or ID" />
            </div>
            <div className="space-y-1">
              <Label htmlFor="ads-status" className="text-xs text-slate-500">Status</Label>
              <select id="ads-status" className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-sm" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1) }}>
                <option value="">All statuses</option>
                {CAMPAIGN_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <Button variant="outline" onClick={() => void load()} disabled={loading || busy}><RefreshCw className={loading ? 'size-4 animate-spin' : 'size-4'} />Refresh</Button>
          </div>

          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-left text-slate-500">
                  <th className="px-3 py-2 font-medium">Campaign</th>
                  <th className="px-3 py-2 font-medium">Objective</th>
                  <th className="px-3 py-2 font-medium">Status</th>
                  <th className="px-3 py-2 font-medium">Daily budget</th>
                  <th className="px-3 py-2 font-medium">Insights</th>
                  <th className="px-3 py-2 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.length ? rows.map((campaign) => {
                  const status = (campaign.status || '').toLowerCase()
                  return (
                    <tr key={campaign.campaign_id || campaign.name} className="border-b border-slate-100 align-top">
                      <td className="px-3 py-2">
                        <p className="font-medium text-slate-900">{campaign.name || '—'}</p>
                        <p className="font-mono text-xs text-slate-400">{campaign.campaign_id || '—'}</p>
                        {campaign.updated_at ? <p className="text-[11px] text-slate-400">{campaign.updated_at}</p> : null}
                      </td>
                      <td className="px-3 py-2 text-slate-600">{campaign.objective || '—'}</td>
                      <td className="px-3 py-2">{statusBadge(campaign.status)}</td>
                      <td className="px-3 py-2 text-slate-600">
                        {campaign.daily_budget === null || campaign.daily_budget === undefined || campaign.daily_budget === '' ? '—' : `${formatMetric(campaign.daily_budget)} ${campaign.currency || ''}`}
                      </td>
                      <td className="px-3 py-2"><InsightsPreview insights={campaign.insights} /></td>
                      <td className="px-3 py-2">
                        <div className="flex flex-wrap gap-1">
                          <Button size="sm" variant="outline" onClick={() => editCampaign(campaign)}>Edit</Button>
                          {status === 'active' ? (
                            <Button size="sm" variant="outline" onClick={() => setStatus(campaign, 'paused')}><Pause className="size-3.5" />Pause</Button>
                          ) : (
                            <Button size="sm" variant="outline" onClick={() => setStatus(campaign, 'active')}><Play className="size-3.5" />Activate</Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                }) : (
                  <tr><td className="px-3 py-6 text-slate-500" colSpan={6}>{loading ? 'Loading campaigns…' : 'No campaigns found.'}</td></tr>
                )}
              </tbody>
            </table>
          </div>

          {total > PAGE_SIZE ? (
            <div className="flex items-center justify-between gap-2 text-sm text-slate-500">
              <span>Page {page} of {pageCount} ({total} campaigns)</span>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" disabled={page <= 1 || loading} onClick={() => setPage((p) => Math.max(1, p - 1))}>Previous</Button>
                <Button size="sm" variant="outline" disabled={page >= pageCount || loading} onClick={() => setPage((p) => Math.min(pageCount, p + 1))}>Next</Button>
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{form.campaign_id ? 'Edit campaign' : 'Create campaign'}</CardTitle>
          <CardDescription>Drafts save through the audited Meta ads contract; status controls whether the campaign is draft, active, or paused.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="campaign-objective">Objective</Label>
            <select id="campaign-objective" className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-sm" value={form.objective} onChange={(e) => setForm({ ...form, objective: e.target.value })}>
              {OBJECTIVE_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
            </select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="campaign-name">Campaign name</Label>
            <Input id="campaign-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. December leads push" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="campaign-budget">Daily budget (minor unit)</Label>
            <Input id="campaign-budget" value={form.daily_budget} onChange={(e) => setForm({ ...form, daily_budget: e.target.value })} placeholder="e.g. 50000" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="campaign-currency">Currency</Label>
            <Input id="campaign-currency" value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })} placeholder="BDT" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="campaign-status">Status</Label>
            <select id="campaign-status" className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-sm" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
              {CAMPAIGN_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div className="flex items-end gap-2">
            <Button onClick={saveCampaign} disabled={busy || !form.name.trim()}><Megaphone className="size-4" />{form.campaign_id ? 'Save campaign' : 'Create campaign'}</Button>
            {form.campaign_id ? (
              <Button variant="outline" onClick={() => setForm({ campaign_id: '', objective: 'OUTCOME_SALES', name: '', status: 'draft', daily_budget: '', currency: 'BDT' })}>New campaign</Button>
            ) : null}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}