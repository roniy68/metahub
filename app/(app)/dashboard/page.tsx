import Link from 'next/link'
import { cookies } from 'next/headers'
import {
  Activity,
  ArrowRight,
  Building2,
  Filter,
  Globe,
  Inbox,
  Megaphone,
  Phone,
  Radio,
  Send,
  ShieldCheck,
  Target,
  Users,
  Workflow,
  Zap,
} from 'lucide-react'
import { DocsFab } from '@/components/docs-fab'
import { SectionCard } from '@/components/section-card'
import { StatCard } from '@/components/stat-card'
import { Badge } from '@/components/ui/badge'
import { COMPANY_COOKIE_NAME, ERP_METHODS } from '@/lib/config'
import { serverFrappeRequest } from '@/lib/api/frappe'
import { requireUser } from '@/lib/auth/session'
import type { MetaDashboardSummary } from '@/lib/types'

export const metadata = { title: 'Dashboard' }

type StageRow = { stage: string; count: number }

function StageBar({ rows, accent }: { rows: StageRow[]; accent?: string }) {
  const max = Math.max(1, ...rows.map((row) => row.count))
  return (
    <div className="space-y-2.5">
      {rows.map((row) => (
        <div key={row.stage || '—'} className="grid grid-cols-[7.5rem_1fr_3rem] items-center gap-3">
          <span className="truncate text-xs font-semibold text-slate-600" title={row.stage || '—'}>
            {row.stage || '—'}
          </span>
          <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
            <div
              className={`h-full rounded-full ${accent ?? 'bg-gradient-to-r from-indigo-500 to-sky-400'}`}
              style={{ width: `${Math.max(row.count > 0 ? 4 : 0, (row.count / max) * 100)}%` }}
            />
          </div>
          <span className="text-right text-xs font-bold tabular-nums text-slate-900">{row.count}</span>
        </div>
      ))}
    </div>
  )
}

function SupplyLeg({ label, rows, accent }: { label: string; rows: Array<{ key: string; count: number }>; accent?: string }) {
  const total = rows.reduce((sum, row) => sum + row.count, 0)
  const top = [...rows].sort((a, b) => b.count - a.count).slice(0, 4)
  return (
    <div className="rounded-xl border border-slate-200 bg-white/70 p-3">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400">{label}</span>
        <span className="text-lg font-black tabular-nums text-slate-950">{total.toLocaleString()}</span>
      </div>
      {top.length ? (
        <ul className="mt-2 space-y-1.5">
          {top.map((row) => {
            const pct = total ? Math.round((row.count / total) * 100) : 0
            return (
              <li key={row.key || '—'} className="grid grid-cols-[6.5rem_1fr_2.5rem] items-center gap-2">
                <span className="truncate text-[11px] font-semibold text-slate-600" title={row.key || '—'}>{row.key || '—'}</span>
                <span className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                  <span
                    className={`block h-full rounded-full ${accent ?? 'bg-gradient-to-r from-indigo-500 to-sky-400'}`}
                    style={{ width: `${Math.max(row.count > 0 ? 4 : 0, pct)}%` }}
                  />
                </span>
                <span className="text-right text-[11px] font-bold tabular-nums text-slate-700">{row.count.toLocaleString()}</span>
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="mt-2 text-[11px] text-slate-400">No records in scope.</p>
      )}
    </div>
  )
}

function QuickAction({
  href,
  label,
  hint,
  icon: Icon,
}: {
  href: string
  label: string
  hint: string
  icon: React.ComponentType<{ className?: string }>
}) {
  return (
    <Link
      href={href}
      className="group flex items-center gap-3 rounded-xl border border-slate-200 bg-white/70 px-4 py-3 shadow-sm transition hover:border-indigo-300 hover:shadow-md"
    >
      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 transition group-hover:bg-indigo-600 group-hover:text-white">
        <Icon className="size-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-bold text-slate-950">{label}</span>
        <span className="block truncate text-xs text-slate-500">{hint}</span>
      </span>
      <ArrowRight className="size-4 shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-indigo-500" />
    </Link>
  )
}

function StatusDot({ status }: { status: string }) {
  const normalized = (status || '').toLowerCase()
  const tone =
    normalized === 'connected' || normalized === 'active' || normalized === 'verified'
      ? 'bg-emerald-500'
      : normalized === 'pending' || normalized === 'expired'
        ? 'bg-amber-500'
        : normalized === 'disabled' || normalized === 'error'
          ? 'bg-rose-500'
          : 'bg-slate-300'
  return <span className={`inline-block size-2 shrink-0 rounded-full ${tone}`} aria-hidden />
}

const META_ACCESS_ROLES = new Set(['Meta Manager', 'Meta Agent', 'Meta Content', 'Meta Analyst'])

export default async function DashboardPage() {
  const user = await requireUser()
  const cookieStore = await cookies()
  const company = cookieStore.get(COMPANY_COOKIE_NAME)?.value

  const firstName = user.name.split(/\s+/)[0] || user.name
  const elevated = user.isAdministrator || user.isWorkshopAdmin
  const hasMetaAccess = elevated || user.roles.some((role) => META_ACCESS_ROLES.has(role))

  let summary: MetaDashboardSummary | null = null
  let summaryError = ''
  if (hasMetaAccess) {
    try {
      const query = company ? `?company=${encodeURIComponent(company)}` : ''
      summary = await serverFrappeRequest<MetaDashboardSummary>(`${ERP_METHODS.metaDashboardSummary}${query}`)
    } catch (error) {
      summaryError = error instanceof Error ? error.message : 'Meta summary unavailable'
    }
  }
  const pipeline = summary?.pipeline
  const crmLeads = summary?.crmLeads
  const crmDeals = summary?.crmDeals
  const supplyChain = summary?.supplyChain
  const inbox = summary?.inbox
  const calls = summary?.calls
  const webhooks = summary?.webhooks
  const channels = summary?.channels ?? []
  const activity = summary?.activity ?? []
  const connectedChannels = channels.filter((channel) => (channel.status || '').toLowerCase() === 'connected').length

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-indigo-600">Command center</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-950 sm:text-3xl">
            Welcome back, <span className="meta-text-gradient">{firstName}</span>
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {company ? (
              <>
                Scoping to <span className="font-semibold text-slate-700">{company}</span>
              </>
            ) : (
              'All companies in your scope, live from the ERP.'
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {company ? (
            <Badge variant="secondary" className="bg-indigo-50 text-indigo-700">
              <Building2 className="mr-1 size-3" /> {company}
            </Badge>
          ) : null}
          <Badge variant="secondary" className="bg-emerald-50 text-emerald-700">
            Signed in
          </Badge>
        </div>
      </div>

      {summaryError && !summary ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <span className="font-semibold">Meta metrics unavailable:</span> {summaryError}
        </div>
      ) : null}

      {!hasMetaAccess ? (
        <SessionPanel user={user} elevated={elevated} />
      ) : (
        <DashboardMetrics
          pipeline={pipeline}
          crmLeads={crmLeads}
          crmDeals={crmDeals}
          supplyChain={supplyChain}
          inbox={inbox}
          delivery={summary?.delivery}
          calls={calls}
          webhooks={webhooks}
          channels={channels}
          activity={activity}
          connectedChannels={connectedChannels}
          user={user}
          elevated={elevated}
        />
      )}

      <DocsFab />
    </div>
  )
}

type SessionUser = Awaited<ReturnType<typeof requireUser>>

function SessionPanel({ user, elevated }: { user: SessionUser; elevated: boolean }) {
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <SectionCard title="Session" description="Identity supplied by the ERP session." icon={ShieldCheck}>
        <dl className="grid gap-4 sm:grid-cols-2">
          <div className="min-w-0">
            <dt className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400">User</dt>
            <dd className="mt-1 truncate text-sm font-medium text-slate-900" title={user.name}>
              {user.name}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400">Access</dt>
            <dd className="mt-1 text-sm font-medium text-slate-900">
              {elevated ? 'Elevated' : 'Standard'} · {user.roles.length} roles
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400">Shop scope</dt>
            <dd className="mt-1 truncate text-sm font-medium text-slate-900" title={user.shopIds.join(', ')}>
              {user.shopIds.length ? user.shopIds.join(', ') : '—'}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400">Email</dt>
            <dd className="mt-1 truncate text-sm font-medium text-slate-900" title={user.email || ''}>
              {user.email || '—'}
            </dd>
          </div>
        </dl>
        {user.roles.length ? (
          <div className="mt-4 flex flex-wrap gap-1.5">
            {user.roles.slice(0, 10).map((role) => (
              <Badge key={role} variant="secondary" className="bg-indigo-50 text-indigo-700">
                {role}
              </Badge>
            ))}
          </div>
        ) : null}
      </SectionCard>
      <SectionCard title="Capabilities" description="Raw ERP capability list. UI guards never replace ERP authorization." icon={KeyRoundSquare}>
        {user.capabilities.length ? (
          <div className="flex flex-wrap gap-2">
            {user.capabilities.slice(0, 24).map((capability) => (
              <Badge key={capability} variant="outline" className="font-mono text-[11px]">
                {capability}
              </Badge>
            ))}
          </div>
        ) : (
          <p className="text-sm text-slate-500">ERP may rely on roles instead of capability strings.</p>
        )}
      </SectionCard>
    </div>
  )
}

function KeyRoundSquare({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4" />
    </svg>
  )
}

type DashboardMetricsProps = {
  pipeline?: MetaDashboardSummary['pipeline']
  crmLeads?: MetaDashboardSummary['crmLeads']
  crmDeals?: MetaDashboardSummary['crmDeals']
  supplyChain?: MetaDashboardSummary['supplyChain']
  inbox?: MetaDashboardSummary['inbox']
  delivery?: MetaDashboardSummary['delivery']
  calls?: MetaDashboardSummary['calls']
  webhooks?: MetaDashboardSummary['webhooks']
  channels: MetaDashboardSummary['channels']
  activity: MetaDashboardSummary['activity']
  connectedChannels: number
  user: SessionUser
  elevated: boolean
}

const DELIVERY_STATUS_ROWS = [
  { key: 'sent', label: 'Sent', bar: 'bg-slate-400', dot: 'bg-slate-400' },
  { key: 'delivered', label: 'Delivered', bar: 'bg-sky-500', dot: 'bg-sky-500' },
  { key: 'read', label: 'Read', bar: 'bg-emerald-500', dot: 'bg-emerald-500' },
  { key: 'failed', label: 'Failed', bar: 'bg-rose-500', dot: 'bg-rose-500' },
  { key: 'queued', label: 'Queued', bar: 'bg-amber-400', dot: 'bg-amber-400' },
] as const

function DeliveryPanel({ delivery }: { delivery?: MetaDashboardSummary['delivery'] }) {
  const totals = delivery?.totals ?? {}
  const daily = delivery?.daily ?? []
  const dayTotal = (row: { date: string } & Record<string, number>) =>
    DELIVERY_STATUS_ROWS.reduce((sum, status) => sum + (row[status.key] ?? 0), 0)
  const maxDay = Math.max(1, ...daily.map(dayTotal))
  const rate = delivery ? Math.round(delivery.deliveryRate * 100) : 0
  return (
    <SectionCard title="Message delivery" description="Outbound delivery receipts for the last 7 days." icon={Send}>
      {delivery && delivery.total > 0 ? (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            {DELIVERY_STATUS_ROWS.map((status) => (
              <span
                key={status.key}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700"
              >
                <span className={`size-2 rounded-full ${status.dot}`} />
                {status.label}
                <span className="font-bold text-slate-950">{totals[status.key] ?? 0}</span>
              </span>
            ))}
            <Badge className="ml-auto bg-indigo-600 text-white">{rate}% delivered</Badge>
          </div>
          <div className="flex h-28 items-end gap-1.5 sm:gap-2">
            {daily.map((row) => {
              const total = dayTotal(row)
              return (
                <div key={row.date} className="flex min-w-0 flex-1 flex-col items-center gap-1" title={`${row.date}: ${total} outbound`}>
                  <div className="flex h-20 w-full flex-col justify-end overflow-hidden rounded-md bg-slate-100">
                    {DELIVERY_STATUS_ROWS.map((status) => {
                      const count = row[status.key] ?? 0
                      if (!count) return null
                      return (
                        <div
                          key={status.key}
                          className={`w-full ${status.bar}`}
                          style={{ height: `${Math.max(4, Math.round((count / maxDay) * 100))}%` }}
                        />
                      )
                    })}
                  </div>
                  <span className="truncate text-[9px] font-medium text-slate-400">{row.date.slice(5)}</span>
                </div>
              )
            })}
          </div>
        </div>
      ) : (
        <div className="rounded-lg border border-dashed border-slate-300 py-8 text-center">
          <p className="text-sm font-medium text-slate-900">No outbound messages in the last 7 days</p>
          <p className="mt-1 text-xs text-slate-500">
            Delivery receipts appear here as webhooks confirm sent, delivered, and read.
          </p>
        </div>
      )}
    </SectionCard>
  )
}

function DashboardMetrics({
  pipeline,
  crmLeads,
  crmDeals,
  supplyChain,
  inbox,
  delivery,
  calls,
  webhooks,
  channels,
  activity,
  connectedChannels,
  user,
  elevated,
}: DashboardMetricsProps) {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Meta pipeline"
          value={pipeline?.total ?? 0}
          hint={
            pipeline && pipeline.total > 0
              ? `${Math.round(pipeline.conversionRate * 100)}% resolved (Won+Lost)`
              : 'Lead ads not synced yet'
          }
          icon={Filter}
        />
        <StatCard
          label="CRM leads"
          value={crmLeads?.total ?? 0}
          hint={
            crmLeads
              ? `+${crmLeads.today} today · +${crmLeads.week} this week`
              : 'No CRM lead data'
          }
          icon={Target}
        />
        <StatCard
          label="Inbox"
          value={inbox?.conversations ?? 0}
          hint={
            inbox
              ? `${inbox.unread} unread · ${inbox.messagesToday} messages today`
              : 'No inbox data'
          }
          icon={Inbox}
        />
        <StatCard
          label="Calls"
          value={calls?.total ?? 0}
          hint={calls ? `${calls.today} today · ${calls.missed} missed` : 'No call data'}
          icon={Phone}
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <SectionCard
          title="Lead-ad pipeline"
          description="Meta lead events by funnel stage."
          icon={Filter}
        >
          {pipeline && pipeline.total > 0 ? (
            <StageBar rows={pipeline.byStage.map((row) => ({ stage: row.stage, count: row.count }))} />
          ) : (
            <div className="rounded-lg border border-dashed border-slate-300 py-8 text-center">
              <p className="text-sm font-medium text-slate-900">No Meta lead events yet</p>
              <p className="mt-1 text-xs text-slate-500">
                Import lead forms or connect webhooks to populate this funnel.
              </p>
            </div>
          )}
        </SectionCard>

        <SectionCard
          title="CRM funnel"
          description="Frappe CRM leads by status, deals by stage."
          icon={Target}
        >
          <div className="space-y-5">
            <div>
              <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400">
                Leads {crmLeads ? `· ${crmLeads.total}` : ''}
              </p>
              {crmLeads && crmLeads.byStatus.length ? (
                <StageBar
                  rows={crmLeads.byStatus.map((row) => ({ stage: row.key, count: row.count }))}
                  accent="bg-gradient-to-r from-emerald-500 to-teal-400"
                />
              ) : (
                <p className="text-xs text-slate-500">No CRM leads in scope.</p>
              )}
            </div>
            <div>
              <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400">
                Deals {crmDeals ? `· ${crmDeals.total}` : ''}
              </p>
              {crmDeals && crmDeals.byStatus.length ? (
                <StageBar
                  rows={crmDeals.byStatus.map((row) => ({ stage: row.key, count: row.count }))}
                  accent="bg-gradient-to-r from-amber-500 to-orange-400"
                />
              ) : (
                <p className="text-xs text-slate-500">No deals linked to Meta leads yet.</p>
              )}
            </div>
          </div>
        </SectionCard>
      </div>

      <SectionCard
        title="Supply chain"
        description={`Workshop production & procurement legs for the same companies${supplyChain ? ` · ${supplyChain.total.toLocaleString()} records` : ''}.`}
        icon={Workflow}
      >
        {supplyChain ? (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <SupplyLeg label="Service orders" rows={supplyChain.serviceOrders} accent="bg-gradient-to-r from-indigo-500 to-sky-400" />
            <SupplyLeg label="Jobs" rows={supplyChain.jobs} accent="bg-gradient-to-r from-emerald-500 to-teal-400" />
            <SupplyLeg label="Part requests" rows={supplyChain.partRequests} accent="bg-gradient-to-r from-amber-500 to-orange-400" />
            <SupplyLeg label="Purchase orders" rows={supplyChain.purchaseOrders} accent="bg-gradient-to-r from-rose-500 to-pink-400" />
          </div>
        ) : (
          <p className="text-xs text-slate-500">No supply-chain data in scope.</p>
        )}
      </SectionCard>

      <DeliveryPanel delivery={delivery} />

      <div className="grid gap-5 lg:grid-cols-3">
        <SectionCard title="Channels" description="Connected Meta assets in scope." icon={Radio} className="lg:col-span-1">
          {channels.length ? (
            <ul className="space-y-2.5">
              {channels.slice(0, 8).map((channel) => (
                <li key={channel.id} className="flex items-center gap-2.5">
                  <StatusDot status={channel.status} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-slate-900" title={channel.name}>
                      {channel.name}
                    </span>
                    <span className="block truncate text-xs text-slate-500">{channel.type || 'Channel'}</span>
                  </span>
                  {!channel.enabled ? (
                    <Badge variant="outline" className="text-[10px]">
                      off
                    </Badge>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-500">No channels in this scope.</p>
          )}
          {channels.length ? (
            <p className="mt-4 text-xs text-slate-500">
              {connectedChannels} of {channels.length} connected
            </p>
          ) : null}
        </SectionCard>

        <SectionCard title="Recent conversations" description="Latest inbox activity." icon={Activity} className="lg:col-span-2">
          {activity.length ? (
            <ul className="space-y-2.5">
              {activity.map((item) => (
                <li key={item.id}>
                  <Link
                    href="/meta/contacts"
                    className="flex items-center gap-3 rounded-lg border border-slate-100 px-3 py-2.5 transition hover:border-indigo-200 hover:bg-indigo-50/40"
                  >
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500">
                      <Users className="size-3.5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-slate-900">
                        {item.channel || item.channelType || 'Conversation'}
                      </span>
                      <span className="block truncate text-xs text-slate-500" title={item.lastMessage}>
                        {item.lastMessage || '—'}
                      </span>
                    </span>
                    {item.unreadCount > 0 ? (
                      <Badge className="bg-indigo-600 text-white">{item.unreadCount}</Badge>
                    ) : (
                      <Badge variant="outline" className="text-[10px]">
                        {item.status || 'open'}
                      </Badge>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <div className="rounded-lg border border-dashed border-slate-300 py-8 text-center">
              <p className="text-sm font-medium text-slate-900">No conversations yet</p>
              <p className="mt-1 text-xs text-slate-500">
                Incoming WhatsApp, Messenger, or Instagram messages will appear here.
              </p>
            </div>
          )}
        </SectionCard>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <SectionCard title="Quick actions" description="Jump into the surfaces you use most." icon={Zap}>
          <div className="grid gap-3 sm:grid-cols-2">
            <QuickAction href="/meta" label="MetaHub workspace" hint="Inbox, feed, assets" icon={Globe} />
            <QuickAction href="/meta/contacts" label="Contacts" hint="People & funnel" icon={Users} />
            <QuickAction href="/meta/leads" label="Leads" hint="Lead events & stages" icon={Target} />
            <QuickAction href="/meta/calls" label="Calls" hint="Call log & dialer" icon={Phone} />
            <QuickAction href="/meta/automations" label="Automations" hint="Rules & flows" icon={Workflow} />
            <QuickAction href="/meta/broadcasts" label="Broadcasts" hint="Campaign sends" icon={Megaphone} />
          </div>
        </SectionCard>

        <SectionCard title="Session & access" description="Identity supplied by the ERP session." icon={ShieldCheck}>
          <dl className="grid gap-4 sm:grid-cols-2">
            <div className="min-w-0">
              <dt className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400">User</dt>
              <dd className="mt-1 truncate text-sm font-medium text-slate-900" title={user.name}>
                {user.name}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400">Access</dt>
              <dd className="mt-1 text-sm font-medium text-slate-900">
                {elevated ? 'Elevated' : 'Standard'} · {user.roles.length} roles
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400">Shop scope</dt>
              <dd className="mt-1 truncate text-sm font-medium text-slate-900" title={user.shopIds.join(', ')}>
                {user.shopIds.length ? user.shopIds.join(', ') : '—'}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400">Webhooks (24h)</dt>
              <dd className="mt-1 text-sm font-medium text-slate-900">
                {webhooks ? `${webhooks.last24h} received · ${webhooks.failed} failed` : '—'}
              </dd>
            </div>
          </dl>
          {user.roles.length ? (
            <div className="mt-4 flex flex-wrap gap-1.5">
              {user.roles.slice(0, 8).map((role) => (
                <Badge key={role} variant="secondary" className="bg-indigo-50 text-indigo-700">
                  {role}
                </Badge>
              ))}
            </div>
          ) : null}
        </SectionCard>
      </div>
    </>
  )
}