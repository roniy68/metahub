'use client'

import { useCallback, useEffect, useState } from 'react'
import { Activity, Megaphone, Phone, Target } from 'lucide-react'
import { SectionCard } from '@/components/section-card'
import { Button } from '@/components/ui/button'
import { metaApi } from '@/lib/meta/client'
import type { MetaTeamAnalytics } from '@/lib/types'

function num(value?: number | null): string {
  return typeof value === 'number' && Number.isFinite(value) ? value.toLocaleString() : '—'
}

function formatDuration(seconds?: number | null): string {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds)) return '—'
  if (seconds < 60) return `${Math.round(seconds)}s`
  const minutes = Math.floor(seconds / 60)
  const rest = Math.round(seconds % 60)
  if (minutes < 60) return `${minutes}m ${rest}s`
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`
}

function StatRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-slate-100 py-2 text-sm last:border-b-0">
      <span className="text-slate-500">{label}</span>
      <span className="font-semibold text-slate-900">{value}</span>
    </div>
  )
}

function EmptyPanel() {
  return <p className="py-2 text-sm text-slate-500">No data yet.</p>
}

/**
 * Four-panel team analytics grid for the Meta overview tab:
 * SLA health, lead funnel, broadcast/automation ROI, calls.
 * Mobile-first: single column on phones, 2x2 on lg.
 */
export function TeamAnalyticsPanels({ company }: { company?: string }) {
  const [data, setData] = useState<MetaTeamAnalytics | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const result = await metaApi.teamAnalytics({ company: company || undefined })
      setData(result ?? null)
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Request failed')
    } finally {
      setLoading(false)
    }
  }, [company])

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void load() }, [load])

  const funnel = data?.funnel
  const maxStage = Math.max(1, ...(funnel?.by_stage ?? []).map((stage) => stage.count ?? 0))

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-bold tracking-[0.16em] text-indigo-600 uppercase">Team analytics</p>
        <Button size="sm" variant="outline" className="h-7 px-2 text-xs" onClick={() => void load()} disabled={loading}>
          {loading ? 'Loading…' : 'Refresh'}
        </Button>
      </div>

      {error ? (
        <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          Analytics unavailable: {error}
        </p>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2">
        <SectionCard title="SLA health" description="Conversation response targets." icon={Activity}>
          {data?.sla ? (
            <div>
              <StatRow label="Open conversations" value={num(data.sla.open_conversations)} />
              <StatRow label="Unassigned" value={num(data.sla.unassigned)} />
              <StatRow label="Avg first response" value={formatDuration(data.sla.avg_first_response_seconds)} />
              <StatRow label="Breaches (24h)" value={num(data.sla.breaches_24h)} />
            </div>
          ) : (
            <EmptyPanel />
          )}
        </SectionCard>

        <SectionCard title="Lead funnel" description="Imported lead events by CRM stage." icon={Target}>
          {funnel && funnel.by_stage?.length ? (
            <div className="space-y-2">
              {funnel.by_stage.map((stage) => (
                <div key={stage.stage} className="text-sm">
                  <div className="flex items-center justify-between gap-4">
                    <span className="truncate text-slate-500">{stage.stage}</span>
                    <span className="font-semibold text-slate-900">{num(stage.count)}</span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-indigo-500"
                      style={{ width: `${Math.round(((stage.count ?? 0) / maxStage) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
              <div className="border-t border-slate-100 pt-2">
                <StatRow label="Total leads" value={num(funnel.total)} />
                <StatRow label="Conversion rate" value={typeof funnel.conversion_rate === 'number' ? `${Math.round(funnel.conversion_rate * 100)}%` : '—'} />
              </div>
            </div>
          ) : (
            <EmptyPanel />
          )}
        </SectionCard>

        <SectionCard title="Broadcast & automation ROI" description="Outbound volume and automation activity." icon={Megaphone}>
          {data?.roi ? (
            <div>
              <StatRow label="Broadcasts sent" value={num(data.roi.broadcasts_sent)} />
              <StatRow label="Broadcasts failed" value={num(data.roi.broadcasts_failed)} />
              <StatRow label="Automation triggers" value={num(data.roi.automation_triggers)} />
              <StatRow label="Templates pending" value={num(data.roi.templates_pending)} />
            </div>
          ) : (
            <EmptyPanel />
          )}
        </SectionCard>

        <SectionCard title="Calls" description="Inbound, outbound, and missed call volume." icon={Phone}>
          {data?.calls ? (
            <div>
              <StatRow label="Inbound" value={num(data.calls.inbound)} />
              <StatRow label="Outbound" value={num(data.calls.outbound)} />
              <StatRow label="Missed" value={num(data.calls.missed)} />
            </div>
          ) : (
            <EmptyPanel />
          )}
        </SectionCard>
      </div>
    </div>
  )
}