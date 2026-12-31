'use client'

import { useEffect, useMemo, useState, useTransition, type Dispatch, type ReactNode, type SetStateAction } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { AlertTriangle, Building2, CheckCircle2, ChevronDown, Circle, CloudDownload, ExternalLink, Globe, Link2, Megaphone, MessageSquare, Newspaper, RefreshCw, Rss, Send, ShoppingBag, UserPlus, Webhook, XCircle, type LucideIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { metaApi, type MetaAssetOption, type MetaCatalogProduct, type MetaInsight } from '@/lib/meta/client'
import { AdsManager } from '@/components/meta/ads-manager'
import { CompanySetupGuide } from '@/components/meta/company-setup-guide'
import { LiveDot } from '@/components/meta/live-dot'
import { ConfigurationModeSelector, CredentialSectionStatus, FALLBACK_CONFIGURATION_MODES, ManualAssetPanel, SystemUserTokenPanel } from '@/components/meta/configuration-modes'
import { ActivationPanel, useActivation } from '@/components/meta/activation-console'
import { CatalogManager } from '@/components/meta/catalog-manager'
import { DevConsoleGuide } from '@/components/meta/dev-console-guide'
import { EmbeddedSignupCard } from '@/components/meta/embedded-signup-card'
import { FeedTab } from '@/components/meta/feed-tab'
import { TeamAnalyticsPanels } from '@/components/meta/team-analytics-panels'
import { PanelTabs } from '@/components/meta/panel-tabs'
import { useToaster } from '@/components/ui/toaster'
import { getCompanyContext, setCompanyContext } from '@/lib/api/client'
import { useLocalStorageState } from '@/hooks/use-local-storage-state'
import { useCompanyContext } from '@/hooks/use-company-context'
import { useMetaRealtime } from '@/hooks/use-meta-realtime'
import type { MetaChannel, MetaCompanyUser, MetaConnection, MetaConnectionSummary, MetaConversationThread, MetaIntegrationStatus, MetaInteraction, MetaLeadEvent, MetaLoadAll, MetaVerifyCheck, MetaVerifyReport, SessionUser } from '@/lib/types'

type Tab = 'overview' | 'inbox' | 'feed' | 'subs' | 'leads' | 'ads' | 'catalog' | 'publish' | 'signup' | 'setup'
type PublishForm = { message: string; link: string; image_url: string; caption: string; reason: string; confirm: boolean }
type ProductForm = { retailer_id: string; name: string; price: string; currency: string; availability: string; image_url: string; url: string; reason: string; confirm: boolean }
type ProfileForm = { profileName: string; appId: string; loginConfigurationId: string; embeddedConfigId: string; graphApiVersion: string; appSecret: string; notes: string }
type ConnectionForm = { name: string; appId: string; loginConfigurationId: string; embeddedConfigId: string; graphApiVersion: string; appSecret: string; webhookVerifyToken: string; notes: string }
type AdUpdateForm = { object_id: string; object_type: string; status: string; daily_budget: string; lifetime_budget: string; reason: string; confirm: boolean }

/** Tab access flags: `manager` = Manager only, `content` = Manager + Meta Content, `analyst` = Manager + Meta Analyst. */
const TABS: Array<{ id: Tab; label: string; icon: LucideIcon; manager?: boolean; content?: boolean; analyst?: boolean }> = [
  { id: 'overview', label: 'Overview', icon: CheckCircle2, analyst: true },
  { id: 'inbox', label: 'Inbox', icon: MessageSquare },
  { id: 'feed', label: 'Feed', icon: Newspaper },
  { id: 'subs', label: 'Subscriptions', icon: Rss },
  { id: 'leads', label: 'Lead Ads', icon: Globe },
  { id: 'ads', label: 'Ads & Insights', icon: Megaphone, content: true },
  { id: 'catalog', label: 'Catalog', icon: ShoppingBag, content: true },
  { id: 'publish', label: 'Publish', icon: Send, content: true },
  { id: 'signup', label: 'Signup', icon: UserPlus, manager: true },
  { id: 'setup', label: 'Setup', icon: Webhook, manager: true },
]

function err(error: unknown) { return error instanceof Error ? error.message : 'Request failed' }

export function MetaWorkspace({ user }: { user: SessionUser }) {
  const router = useRouter()
  const pathname = usePathname()
  const search = useSearchParams()
  const isManager = user.isAdministrator || user.isWorkshopAdmin || user.roles.includes('Meta Manager')
  const isContent = user.isAdministrator || user.isWorkshopAdmin || user.roles.includes('Meta Content')
  const isAnalyst = user.isAdministrator || user.isWorkshopAdmin || user.roles.includes('Meta Analyst')
  const visibleTabs = TABS.filter(
    (item) =>
      (!item.manager || isManager) &&
      (!item.content || isManager || isContent) &&
      (!item.analyst || isManager || isAnalyst),
  )
  // Tab selection lives in localStorage (clean URLs): a stale value from a
  // previous session is validated against the visible tabs on every render.
  const [storedTab, setStoredTab] = useLocalStorageState<string>('metahub-meta-tab', 'inbox')
  const tab = (visibleTabs.some((item) => item.id === storedTab) ? storedTab : visibleTabs[0]?.id ?? 'inbox') as Tab
  const [company, setCompany] = useState(() => getCompanyContext() || user.shopIds[0] || '')
  const [status, setStatus] = useState<MetaIntegrationStatus | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, startBusy] = useTransition()
  const [noticeState, setNoticeState] = useState<{ text: string; tone: 'ok' | 'warn' } | null>(null)
  const notice = noticeState?.text ?? null
  const toaster = useToaster()
  const setNotice = (text: string | null, tone: 'ok' | 'warn' = 'ok') => {
    setNoticeState(text ? { text, tone } : null)
    // Every workspace notice also pops as a Facebook-style toast; the id keeps
    // the stack coalesced so bursts of syncs replace one card instead of piling up.
    if (text) toaster.push({ id: 'meta-workspace-notice', title: tone === 'warn' ? 'Needs attention' : 'MetaHub', body: text, tone: tone === 'warn' ? 'error' : 'success', durationMs: 6_000 })
  }
  const [error, setError] = useState<string | null>(null)
  const [threads, setThreads] = useState<MetaConversationThread[]>([])
  const [leads, setLeads] = useState<MetaLeadEvent[]>([])
  const [users, setUsers] = useState<MetaCompanyUser[]>([])
  const [selectedThread, setSelectedThread] = useState<MetaConversationThread | null>(null)
  const [messages, setMessages] = useState<MetaInteraction[]>([])
  const [messageText, setMessageText] = useState('')
  const [templateName, setTemplateName] = useState('hello_world')
  const [availableAssets, setAvailableAssets] = useState<MetaAssetOption[]>([])
  const [selectedAssets, setSelectedAssets] = useState<Record<string, boolean>>({})
  const [adChannel, setAdChannel] = useState('')
  const [insights, setInsights] = useState<MetaInsight[]>([])
  const [adUpdate, setAdUpdate] = useState<AdUpdateForm>({ object_id: '', object_type: 'campaign', status: '', daily_budget: '', lifetime_budget: '', reason: '', confirm: false })
  const [catalogChannel, setCatalogChannel] = useState('')
  const [products, setProducts] = useState<MetaCatalogProduct[]>([])
  const [publishChannel, setPublishChannel] = useState('')
  const [publish, setPublish] = useState<PublishForm>({ message: '', link: '', image_url: '', caption: '', reason: 'MetaHub publish', confirm: false })
  const [product, setProduct] = useState<ProductForm>({ retailer_id: '', name: '', price: '', currency: 'BDT', availability: 'in stock', image_url: '', url: '', reason: 'Catalog sync', confirm: false })
  const [profile, setProfile] = useState<ProfileForm>({ profileName: 'Shared Meta App', appId: '', loginConfigurationId: '', embeddedConfigId: '', graphApiVersion: 'v27.0', appSecret: '', notes: '' })
  const [connection, setConnection] = useState<ConnectionForm>({ name: '', appId: '', loginConfigurationId: '', embeddedConfigId: '', graphApiVersion: 'v27.0', appSecret: '', webhookVerifyToken: '', notes: '' })
  const [accountName, setAccountName] = useState('')
  const [loaded, setLoaded] = useState<MetaLoadAll | null>(null)

  const companyOptions = useMemo(() => {
    // availableCompanies is the full enrolled list and stays complete even when
    // the status call is scoped to one company; companies alone can be pinned.
    const ids = status?.availableCompanies?.length
      ? status.availableCompanies
      : status?.companies?.length
        ? status.companies
        : user.shopIds
    return ids.length ? ids : ['']
  }, [status, user.shopIds])

  function selectTab(next: Tab) {
    setStoredTab(next)
  }

  async function load(nextCompany = company) {
    setLoading(true); setError(null)
    // Optimistic company: fetch everything in parallel, reconciling only if the
    // status response reveals a different first company than we guessed.
    const optimistic = nextCompany || user.shopIds[0] || ''
    try {
      const [s, t, l, u] = await Promise.all([
        (isManager || isContent) ? metaApi.status(nextCompany || undefined).catch((e) => { setError(err(e)); return null }) : Promise.resolve(null),
        metaApi.threads({ company: optimistic || undefined, page_size: 25 }).catch((e) => { setError((cur) => cur || err(e)); return { data: [] as MetaConversationThread[] } }),
        metaApi.leads({ company: optimistic || undefined, page_size: 25 }).catch((e) => { setError((cur) => cur || err(e)); return { data: [] as MetaLeadEvent[] } }),
        (isManager && optimistic) ? metaApi.companyUsers({ company: optimistic }).catch(() => null) : Promise.resolve(null),
      ])
      setStatus(s)
      setThreads(t?.data ?? [])
      setLeads(l?.data ?? [])
      setUsers(u?.data ?? [])
      const resolved = nextCompany || s?.companies?.[0] || user.shopIds[0] || ''
      if (resolved && resolved !== company) setCompany(resolved)
      if (resolved) setCompanyContext(resolved)
      if (s?.sharedApp) {
        setProfile((p) => ({ ...p, profileName: s.sharedApp?.name || p.profileName, appId: s.sharedApp?.appId || p.appId, loginConfigurationId: s.sharedApp?.loginConfigurationId || p.loginConfigurationId, embeddedConfigId: s.sharedApp?.embeddedConfigId || p.embeddedConfigId, graphApiVersion: s.sharedApp?.graphApiVersion || p.graphApiVersion }))
      }
      if (s?.connections?.[0]) {
        const c = s.connections[0]
        setConnection((p) => ({ ...p, name: c.name || p.name, appId: c.appId || p.appId, loginConfigurationId: c.loginConfigurationId || p.loginConfigurationId, embeddedConfigId: c.embeddedConfigId || p.embeddedConfigId, graphApiVersion: c.graphApiVersion || p.graphApiVersion }))
      }
    } catch (e) { setError(err(e)) } finally { setLoading(false) }
  }

  // eslint-disable-next-line react-hooks/set-state-in-effect, react-hooks/exhaustive-deps
  useEffect(() => { void load(company) }, [company])

  // The sidebar company switcher is the global source of truth: mirror it into
  // local state so the workspace re-scopes (and reloads) on every switch.
  const ctxCompany = useCompanyContext()
  useEffect(() => {
    const timer = setTimeout(() => { if (ctxCompany) setCompany(ctxCompany) }, 0)
    return () => clearTimeout(timer)
  }, [ctxCompany])

  // Near-realtime: heavy lists reload only when the watermark pulse shows the
  // selected company's leads/interactions/conversations actually moved.
  const { transport } = useMetaRealtime({
    enabled: true,
    onChange: (changed) => {
      const relevant = changed.filter((c) => !company || c.company === company)
      if (!relevant.length) return
      const signals = new Set(relevant.flatMap((c) => c.signals))
      if (signals.has('leadEvents') || signals.has('interactions') || signals.has('conversations')) {
        void metaApi.threads({ company: company || undefined, page_size: 25 }).then((r) => setThreads(r?.data ?? [])).catch(() => {})
        void metaApi.leads({ company: company || undefined, page_size: 25 }).then((r) => setLeads(r?.data ?? [])).catch(() => {})
      }
    },
  })

  useEffect(() => {
    if (search.get('connected') === null) return
    const callbackOk = search.get('connected') === '1'
    const callbackNotice = search.get('notice')
    const callbackCompany = search.get('company') || company
    // Consume the OAuth callback params, then leave a clean URL behind: the
    // tab lives in localStorage and the company in the shared context.
    router.replace(pathname)
    startBusy(async () => {
      setError(null)
      try {
        const result = await metaApi.loadAll({ company: callbackCompany || undefined, backfill: 1 })
        setLoaded(result)
        if (callbackCompany) {
          setCompany(callbackCompany)
          setCompanyContext(callbackCompany)
        }
        setNotice(callbackNotice || (callbackOk ? 'Facebook connected. All Meta assets, conversations, and leads are loaded.' : 'Facebook connection did not complete.'), callbackOk ? 'ok' : 'warn')
        await load(callbackCompany)
      } catch (e) { setError(err(e)) }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function connectAccount(connectionId?: string) {
    run(async () => {
      if (!company) throw new Error('Select a company first')
      const result = await metaApi.connectStart({
        company,
        connection: connectionId,
        name: connectionId ? undefined : accountName || undefined,
        return_to: window.location.origin,
      })
      if (result?.url) window.location.assign(result.url)
      else setNotice('OAuth URL was not returned by the backend.')
    })
  }

  async function loadThread(thread: MetaConversationThread) {
    setSelectedThread(thread)
    try {
      const r = await metaApi.interactions({ company: company || undefined, search: thread.conversationId, page_size: 100 })
      const rows = (r.data ?? []).filter((i) => (i.conversation_id || i.external_user_id || i.sender_contact) === thread.conversationId)
      setMessages(rows.reverse())
    } catch (e) { setError(err(e)) }
  }

  function run(fn: () => Promise<void>) {
    startBusy(async () => { setError(null); setNotice(null); try { await fn() } catch (e) { setError(err(e)) } })
  }

  /** Run one history sync per channel; each failure is counted, never fatal. */
  async function syncChannels(kind: string, targets: MetaChannel[]) {
    let imported = 0
    let failed = 0
    for (const ch of targets) {
      try {
        const r = await metaApi.syncHistory({ channel: ch.id, kind, limit: 50 })
        imported += Number(r?.imported ?? 0)
      } catch { failed += 1 }
    }
    return { imported, failed }
  }

  const channels = status?.channels ?? []
  const pages = channels.filter((c) => c.type === 'Facebook Page')
  const instagrams = channels.filter((c) => c.type === 'Instagram Professional Account')
  const whatsapps = channels.filter((c) => c.type === 'WhatsApp Business Account')
  const adAccounts = channels.filter((c) => c.type === 'Ad Account')
  const catalogs = channels.filter((c) => c.type === 'Catalogue')

  return (
    <div className="flex flex-col gap-3 lg:h-full lg:overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-indigo-600">Meta Business</p>
            <h1 className="text-xl font-extrabold tracking-tight text-slate-950 sm:text-2xl">MetaHub integration</h1>
            <LiveDot transport={transport} />
          </div>
          <p className="mt-0.5 truncate text-xs text-slate-500" title="Connect Meta assets, manage inbox and leads, review ads, sync catalog data, and publish content through the Frappe-backed Meta contract.">Connect Meta assets, manage inbox and leads, review ads, sync catalog data, and publish content.</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5">
            <Building2 className="size-4 text-slate-400" />
            <select className="bg-transparent text-sm font-medium text-slate-900 outline-none" value={company} onChange={(e) => { setCompany(e.target.value); setCompanyContext(e.target.value) }}>
              <option value="">Select company</option>
              {companyOptions.map((c) => <option key={c || 'none'} value={c}>{c || 'No company'}</option>)}
            </select>
          </div>
          <Button variant="outline" size="sm" onClick={() => run(load)} disabled={busy || loading}><RefreshCw className={busy || loading ? 'size-4 animate-spin' : 'size-4'} />Refresh</Button>
        </div>
      </div>

      {error ? <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-700">{error}</div> : null}
      {notice ? <div className={noticeState?.tone === 'warn' ? 'rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-700' : 'rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-700'}>{notice}</div> : null}

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Metric title="Channels" value={String(channels.length)} hint={`${pages.length} pages · ${instagrams.length} IG · ${whatsapps.length} WA`} icon={Globe} />
        <Metric title="Threads" value={String(threads.length)} hint="Conversation threads" icon={MessageSquare} />
        <Metric title="Lead events" value={String(leads.length)} hint="Imported Meta leads" icon={Globe} />
        <Metric title="Webhook" value={status?.webhookHealth?.waitingForFirstEvent ? 'Waiting' : status?.webhookHealth ? 'Active' : 'Unknown'} hint={status?.webhookHealth?.lastEventAt ? `Last: ${status.webhookHealth.lastEventAt}` : 'No event recorded'} icon={Webhook} />
      </div>

      <PanelTabs tabs={visibleTabs.map((t) => ({ id: t.id, label: t.label, icon: t.icon }))} active={tab} onChange={(id) => selectTab(id as Tab)} />

      <div className="lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:pr-1">

      {tab === 'overview' ? <TeamAnalyticsPanels company={company} /> : null}

      {tab === 'overview' ? <Overview status={status} connections={status?.connections ?? []} accountName={accountName} setAccountName={setAccountName} loaded={loaded} isManager={isManager} onConnect={() => connectAccount()} onReconnect={(id: string) => connectAccount(id)} onSync={() => run(async () => { await metaApi.syncAssets({ company }); setNotice('Assets synced.'); await load() })} /> : null}

      {tab === 'inbox' ? <div className="space-y-3">{isManager ? <div className="flex flex-wrap items-center justify-end gap-2"><Button size="sm" variant="outline" onClick={() => run(async () => { const r = await syncChannels('chats', channels.filter((c) => c.type !== 'Ad Account' && c.type !== 'Catalogue')); setNotice(`Chat sync complete — ${r.imported} imported${r.failed ? ` · ${r.failed} channel${r.failed === 1 ? '' : 's'} failed` : ''}.`); await load() })} disabled={busy || loading}><CloudDownload className={busy ? 'size-4 animate-spin' : 'size-4'} />Sync chats</Button></div> : null}<Inbox threads={threads} selected={selectedThread} messages={messages} messageText={messageText} setMessageText={setMessageText} templateName={templateName} setTemplateName={setTemplateName} channels={channels} users={users} canManage={isManager} onAssign={(thread: MetaConversationThread, assignedTo: string) => run(async () => { await metaApi.assignConversation({ conversation_id: thread.conversationId, assigned_to: assignedTo, company: thread.company || company }); setNotice('Conversation assignment updated.'); await load(); await loadThread(thread) })} onSelect={(t: MetaConversationThread) => void loadThread(t)} onSend={() => run(async () => {
        if (!selectedThread?.channel || !selectedThread.conversationId) throw new Error('Select a conversation')
        await metaApi.sendMessage({ channel: selectedThread.channel, recipient_id: selectedThread.conversationId, message: messageText })
        setMessageText(''); setNotice('Message sent.'); await loadThread(selectedThread)
      })} onTemplate={() => run(async () => {
        if (!selectedThread?.channel || !selectedThread.conversationId) throw new Error('Select a conversation')
        await metaApi.sendTemplate({ channel: selectedThread.channel, recipient_id: selectedThread.conversationId, template_name: templateName, language_code: 'en_US', components: [] })
        setNotice('Template sent.'); await loadThread(selectedThread)
      })} /></div> : null}

      {tab === 'feed' ? <FeedTab company={company} channels={channels} canSync={isManager} /> : null}

      {tab === 'subs' ? <FeedTab variant="subs" company={company} channels={channels} /> : null}

      {tab === 'leads' ? <div className="space-y-3">{isManager ? <div className="flex flex-wrap items-center justify-end gap-2"><Button size="sm" variant="outline" onClick={() => run(async () => { const r = await syncChannels('leads', pages); setNotice(r.imported ? `Lead Ads sync complete — ${r.imported} new lead${r.imported === 1 ? '' : 's'} imported.` : 'Lead Ads sync complete — no new responses since the last sync.'); await load() })} disabled={busy || loading || !pages.length}><CloudDownload className={busy ? 'size-4 animate-spin' : 'size-4'} />Sync lead forms</Button></div> : null}<Leads leads={leads} users={users} canManage={isManager} onCreate={(event_id: string) => run(async () => { await metaApi.createLead({ event_id }); setNotice('Lead created/linked.'); await load() })} onAssign={(eventId: string, assignedTo: string) => run(async () => { await metaApi.assignLead({ event_id: eventId, assigned_to: assignedTo }); setNotice('Lead assignment updated.'); await load() })} /></div> : null}

      {tab === 'ads' ? <div className="space-y-5"><AdsManager company={company} /><Ads channels={adAccounts} value={adChannel} onChange={setAdChannel} insights={insights} form={adUpdate} setForm={setAdUpdate} onLoad={() => run(async () => {
        const ch = adChannel || adAccounts[0]?.id; if (!ch) throw new Error('No ad account connected')
        const r = await metaApi.insights({ channel: ch, level: 'account', date_preset: 'last_30d' }); setInsights(r.data ?? []); setAdChannel(ch)
      })} onSave={() => run(async () => {
        const ch = adChannel || adAccounts[0]?.id; if (!ch) throw new Error('No ad account connected')
        await metaApi.updateAdObject({ channel: ch, ...adUpdate }); setNotice('Ad object updated.'); await load()
      })} /></div> : null}

      {tab === 'catalog' ? <div className="space-y-5"><CatalogManager company={company} /><Catalog channels={catalogs} value={catalogChannel} onChange={setCatalogChannel} products={products} product={product} setProduct={setProduct} onLoad={() => run(async () => {
        const ch = catalogChannel || catalogs[0]?.id; if (!ch) throw new Error('No catalogue connected')
        const r = await metaApi.assetObjects({ channel: ch, object_type: 'products', limit: 50 }); setProducts(r.data ?? []); setCatalogChannel(ch)
      })} onSave={() => run(async () => {
        const ch = catalogChannel || catalogs[0]?.id; if (!ch) throw new Error('No catalogue connected')
        await metaApi.saveCatalogProduct({ channel: ch, ...product, price: product.price ? Number(product.price) : undefined }); setNotice('Catalog product saved.'); await load()
      })} /></div> : null}

      {tab === 'publish' && (isManager || isContent) ? <Publish channels={[...pages, ...instagrams]} value={publishChannel} onChange={setPublishChannel} form={publish} setForm={setPublish} onPublish={() => run(async () => {
        const ch = [...pages, ...instagrams].find((c) => c.id === (publishChannel || pages[0]?.id || instagrams[0]?.id))
        if (!ch) throw new Error('Connect a Facebook Page or Instagram account first')
        await metaApi.publishPost({ channel: ch.id, channel_type: ch.type, ...publish }); setNotice('Publish request sent to backend.'); setPublish((p) => ({ ...p, message: '', caption: '', link: '', image_url: '', confirm: false }))
      })} /> : null}

      {tab === 'signup' && isManager ? <EmbeddedSignupCard company={company} onUpdated={() => { void load() }} /> : null}

      {tab === 'setup' && isManager ? <Setup status={status} company={company} profile={profile} setProfile={setProfile} connection={connection} setConnection={setConnection} availableAssets={availableAssets} selectedAssets={selectedAssets} setSelectedAssets={setSelectedAssets}
        onSaveProfile={() => run(async () => { await metaApi.saveAppProfile(profile); setNotice('Shared Meta app profile saved.'); await load() })}
        onSaveConnection={() => run(async () => { await metaApi.saveConnection({ ...connection, company }); setNotice('Meta connection saved.'); await load() })}
        onWebhook={() => run(async () => { const r = await metaApi.ensureWebhookToken({ company, connection: status?.connections?.[0]?.id }); setNotice(`Webhook callback: ${r?.callbackUrl || status?.leadWebhookUrl || ''} · Verify token: ${r?.verifyToken || 'already saved'}`); await load() })}
        onDiscover={() => run(async () => { const r = await metaApi.availableAssets(company, status?.connections?.[0]?.id); setAvailableAssets(r.assets ?? []); setNotice(`Found ${(r?.assets ?? []).length} assets.`) })}
        onImport={() => run(async () => { const ids = Object.entries(selectedAssets).filter(([, v]) => v).map(([k]) => k); await metaApi.importAssets({ company, connection: status?.connections?.[0]?.id, asset_ids: ids }); setNotice('Selected assets imported.'); await load() })}
        onSubscribe={(channel: string) => run(async () => { await metaApi.subscribeChannel({ channel }); setNotice('Subscription requested.'); await load() })}
        onSyncHistory={(channel: string, kind: string) => run(async () => { const r = await metaApi.syncHistory({ channel, kind, limit: 25 }); setNotice(`History sync complete (${r?.imported ?? 0} imported).`) })}
        onConnect={() => connectAccount()}
        onSystemTokenSaved={(message: string) => run(async () => { await load(); setNotice(message) })}
        onModeChange={(mode: string) => run(async () => {
          await metaApi.setConfigurationMode({ company, mode })
          setNotice(`Configuration mode for ${company || 'this company'} updated — all Meta flows now use it.`)
          await load()
        })}
        canEditPlatformApp={user.isAdministrator || user.isWorkshopAdmin}
      /> : null}
      </div>
    </div>
  )
}

function Metric({ title, value, hint, icon: Icon }: { title: string; value: string; hint: string; icon: LucideIcon }) {
  return (
    <div className="flex items-center gap-2.5 rounded-xl border border-slate-200/70 bg-white/70 px-3 py-2 shadow-sm backdrop-blur-xl" title={hint}>
      <div className="shrink-0 rounded-lg bg-indigo-50 p-1.5 text-indigo-600"><Icon className="size-4" /></div>
      <div className="min-w-0">
        <p className="truncate text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">{title}</p>
        <p className="flex items-baseline gap-1.5"><span className="text-lg font-extrabold text-slate-950">{value}</span><span className="truncate text-[11px] text-slate-500">{hint}</span></p>
      </div>
    </div>
  )
}

function Overview({ status, connections, accountName, setAccountName, loaded, isManager, onConnect, onReconnect, onSync }: {
  status: MetaIntegrationStatus | null; connections: Array<MetaConnectionSummary | MetaConnection>; accountName: string;
  setAccountName: Dispatch<SetStateAction<string>>; loaded: MetaLoadAll | null; isManager: boolean;
  onConnect: () => void; onReconnect: (id: string) => void; onSync: () => void;
}) {
  return <div className="grid gap-5 lg:grid-cols-2">
    <Card><CardHeader><CardTitle>Connected Facebook accounts</CardTitle><CardDescription>Add multiple Meta accounts for this company. All assets are loaded together.</CardDescription></CardHeader><CardContent className="space-y-3 text-sm">
      {connections.length ? connections.map((c) => <div key={c.id || c.name} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2">
        <div><p className="font-semibold text-slate-900">{c.name}</p><p className="text-xs text-slate-500">{'channelCount' in c ? c.channelCount : 0} assets · {c.tokenConfigured ? 'authorized' : 'awaiting authorization'}</p></div>
        <div className="flex items-center gap-2"><Badge variant="outline">{c.status || 'Pending'}</Badge>{isManager ? <Button size="sm" variant="outline" onClick={() => onReconnect(c.id)}>Reconnect</Button> : null}</div>
      </div>) : <p className="text-slate-500">No Meta accounts connected yet.</p>}
      {isManager ? <div className="flex flex-wrap items-end gap-2 border-t border-slate-100 pt-3">
        <div className="min-w-52 flex-1 space-y-1"><Label htmlFor="account-name">New account name</Label><Input id="account-name" value={accountName} onChange={(e) => setAccountName(e.target.value)} placeholder="e.g. Facebook · Main page" /></div>
        <Button onClick={onConnect}><Link2 className="size-4" />Connect Facebook</Button>
      </div> : null}
      {loaded?.backfill ? <p className="text-xs text-slate-500">Last load: {loaded.backfill.imported} messages imported from {loaded.backfill.attempted} channels ({loaded.backfill.skipped} skipped).</p> : null}
    </CardContent></Card>
    <Card><CardHeader><CardTitle>Connection status</CardTitle><CardDescription>OAuth and asset readiness from Frappe.</CardDescription></CardHeader><CardContent className="space-y-3 text-sm">
      <Row label="OAuth available" value={status?.oauthAvailable ? 'Yes' : 'No'} />
      <Row label="Authorization" value={status?.authorizationConfigured ? 'Configured' : 'Missing'} />
      <Row label="Channels" value={String(status?.channels?.length ?? 0)} />
      <Row label="Threads / leads" value={`${loaded?.inbox?.threadTotal ?? 0} / ${loaded?.inbox?.leadTotal ?? 0}`} />
      <Row label="Callback URL" value={status?.callbackUrl || '—'} mono />
      <Row label="Webhook URL" value={status?.leadWebhookUrl || '—'} mono />
      <div className="flex flex-wrap gap-2 pt-2">
        {isManager ? <Button variant="outline" onClick={onSync}><RefreshCw className="size-4" />Sync assets</Button> : null}
      </div>
    </CardContent></Card>
    <Card className="lg:col-span-2"><CardHeader><CardTitle>Capabilities</CardTitle><CardDescription>Granted scopes and asset availability.</CardDescription></CardHeader><CardContent className="flex flex-wrap gap-2">
      {Object.entries(status?.capabilities ?? {}).length ? Object.entries(status?.capabilities ?? {}).map(([k, v]) => <Badge key={k} variant={v ? 'secondary' : 'outline'} className={v ? 'bg-emerald-50 text-emerald-700' : ''}>{k}: {v ? 'ready' : 'missing'}</Badge>) : <p className="text-sm text-slate-500">No capability data yet.</p>}
    </CardContent></Card>
    {status?.setupSteps?.length ? <Card className="lg:col-span-2"><CardHeader><CardTitle>Go-live checklist</CardTitle><CardDescription>Setup steps reported by the backend for this company.</CardDescription></CardHeader><CardContent className="space-y-2">
      {status.setupSteps.map((step) => <div key={step.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2">
        <div className="min-w-0"><p className="text-sm font-medium text-slate-900">{step.label}</p>{!step.ready && step.action ? <p className="text-xs text-slate-500">{step.action}</p> : null}</div>
        <Badge variant={step.ready ? 'secondary' : 'outline'} className={step.ready ? 'bg-emerald-50 text-emerald-700' : ''}>{step.ready ? 'Ready' : step.external ? 'External' : 'Action needed'}</Badge>
      </div>)}
    </CardContent></Card> : null}
  </div>
}
function Row({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return <div className="flex items-start justify-between gap-4"><span className="text-slate-500">{label}</span><span className={mono ? 'max-w-[70%] break-all font-mono text-xs text-slate-900' : 'text-right font-medium text-slate-900'}>{value}</span></div>
}

function Inbox({ threads, selected, messages, messageText, setMessageText, templateName, setTemplateName, channels, users, canManage, onSelect, onSend, onTemplate, onAssign }: {
  threads: MetaConversationThread[]; selected: MetaConversationThread | null; messages: MetaInteraction[]; messageText: string;
  setMessageText: Dispatch<SetStateAction<string>>; templateName: string; setTemplateName: Dispatch<SetStateAction<string>>;
  channels: MetaChannel[]; users: MetaCompanyUser[]; canManage: boolean; onSelect: (thread: MetaConversationThread) => void; onSend: () => void;
  onTemplate: () => void; onAssign: (thread: MetaConversationThread, assignedTo: string) => void;
}) {
  const channelName = (id?: string) => channels.find((c: MetaChannel) => c.id === id)?.name || id || 'Unknown channel'
  return <div className="grid gap-5 xl:grid-cols-[340px_minmax(0,1fr)]">
    <Card className="min-h-[420px]"><CardHeader><CardTitle>Conversations</CardTitle><CardDescription>Webhook-backed Meta threads.</CardDescription></CardHeader><CardContent className="space-y-2">
      {threads.length ? threads.map((t: MetaConversationThread) => <button key={t.conversationId} onClick={() => onSelect(t)} className={`w-full rounded-lg border px-3 py-3 text-left ${selected?.conversationId === t.conversationId ? 'border-indigo-300 bg-indigo-50' : 'border-slate-200 bg-white hover:bg-slate-50'}`}>
        <div className="flex items-center justify-between gap-2"><p className="truncate text-sm font-semibold text-slate-900">{t.senderName || t.senderContact || t.conversationId}</p><Badge variant="outline">{t.messageCount}</Badge></div>
        <p className="mt-1 truncate text-xs text-slate-500">{t.lastMessage || 'No message text'}</p>
        <p className="mt-1 text-[11px] text-slate-400">{channelName(t.channel)}</p>
      </button>) : <p className="text-sm text-slate-500">No conversations yet. Webhooks must deliver events first.</p>}
    </CardContent></Card>
    <Card className="min-h-[420px]"><CardHeader><CardTitle>{selected ? (selected.senderName || selected.conversationId) : 'Select a conversation'}</CardTitle><CardDescription>{selected ? channelName(selected.channel) : 'Messages and replies appear here.'}</CardDescription></CardHeader><CardContent className="space-y-4">
      {selected && canManage ? <div className="flex flex-wrap items-center gap-2 text-sm"><span className="text-slate-500">Assigned to</span><select className="rounded-lg border border-slate-200 px-2 py-1.5 text-sm" value={selected.assignedTo || ''} onChange={(e) => onAssign(selected, e.target.value)}><option value="">Unassigned</option>{users.map((u) => <option key={u.id} value={u.id}>{u.fullName}</option>)}</select></div> : null}
      <div className="max-h-[360px] space-y-2 overflow-auto rounded-lg border border-slate-200 bg-slate-50 p-3">
        {messages.length ? messages.map((m: MetaInteraction) => <div key={m.name} className={`max-w-[85%] rounded-lg px-3 py-2 text-sm ${m.direction === 'Outbound' ? 'ml-auto bg-indigo-600 text-white' : 'bg-white text-slate-900 border border-slate-200'}`}><p className="whitespace-pre-wrap">{m.message_text || '(no text)'}</p><p className={`mt-1 text-[10px] ${m.direction === 'Outbound' ? 'text-indigo-100' : 'text-slate-400'}`}>{m.direction} · {m.status}</p></div>) : <p className="text-sm text-slate-500">No messages loaded.</p>}
      </div>
      <div className="space-y-2">
        <Label htmlFor="reply">Reply</Label>
        <textarea id="reply" className="min-h-24 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-500" value={messageText} onChange={(e) => setMessageText(e.target.value)} placeholder="Type a reply..." />
        <div className="flex flex-wrap gap-2">
          <Button onClick={onSend} disabled={!selected || !messageText.trim()}><Send className="size-4" />Send message</Button>
          <Input className="max-w-[220px]" value={templateName} onChange={(e) => setTemplateName(e.target.value)} placeholder="Template name" />
          <Button variant="outline" onClick={onTemplate} disabled={!selected || !templateName.trim()}>Send template</Button>
        </div>
        <p className="text-xs text-slate-500">WhatsApp templates require approved template names and appropriate channel type.</p>
      </div>
    </CardContent></Card>
  </div>
}

function Leads({ leads, users, canManage, onCreate, onAssign }: { leads: MetaLeadEvent[]; users: MetaCompanyUser[]; canManage: boolean; onCreate: (id: string) => void; onAssign: (id: string, assignedTo: string) => void }) {
  return <Card><CardHeader><CardTitle>Lead Ads events</CardTitle><CardDescription>Imported Lead Ads payloads from Meta webhooks. CRM Lead creation is audited in Frappe.</CardDescription></CardHeader><CardContent className="overflow-x-auto">
    <table className="w-full text-sm"><thead><tr className="border-b border-slate-200 text-left text-slate-500"><th className="py-2 pr-3">Lead</th><th className="py-2 pr-3">Status</th><th className="py-2 pr-3">CRM Lead</th><th className="py-2 pr-3">Assignee</th><th className="py-2 pr-3">Form/Campaign</th><th className="py-2">Action</th></tr></thead><tbody>
      {leads.length ? leads.map((l) => <tr key={l.name} className="border-b border-slate-100 align-top"><td className="py-3 pr-3 font-medium text-slate-900">{l.meta_lead_id}<div className="text-xs text-slate-500">{l.name}</div></td><td className="py-3 pr-3"><Badge variant="outline">{l.status}</Badge></td><td className="py-3 pr-3">{l.crm_lead || '—'}</td><td className="py-3 pr-3">{canManage ? <select className="rounded-lg border border-slate-200 px-2 py-1 text-xs" value={l.assigned_to || ''} onChange={(e) => onAssign(l.name, e.target.value)}><option value="">Unassigned</option>{users.map((u) => <option key={u.id} value={u.id}>{u.fullName}</option>)}</select> : (l.assigned_to || '—')}</td><td className="py-3 pr-3 text-xs text-slate-500">{l.form_id || '—'} / {l.campaign_id || '—'}</td><td className="py-3">{!l.crm_lead && canManage ? <Button size="sm" variant="outline" onClick={() => onCreate(l.name)}>Create/link CRM lead</Button> : <span className="text-xs text-slate-400">{l.crm_lead ? 'Linked' : 'Manager required'}</span>}</td></tr>) : <tr><td className="py-6 text-slate-500" colSpan={6}>No lead events yet.</td></tr>}
    </tbody></table>
  </CardContent></Card>
}

function Ads({ channels, value, onChange, insights, form, setForm, onLoad, onSave }: {
  channels: MetaChannel[]; value: string; onChange: (value: string) => void; insights: MetaInsight[]; form: AdUpdateForm;
  setForm: Dispatch<SetStateAction<AdUpdateForm>>; onLoad: () => void; onSave: () => void;
}) {
  return <Card><CardHeader><CardTitle>Ads & Insights</CardTitle><CardDescription>Read insights and apply audited status or budget changes to an ad object.</CardDescription></CardHeader><CardContent className="space-y-4">
    <div className="flex flex-wrap gap-2">
      <select className="rounded-lg border border-slate-200 px-3 py-2 text-sm" value={value} onChange={(e) => onChange(e.target.value)}><option value="">Select ad account</option>{channels.map((c: MetaChannel) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
      <Button variant="outline" onClick={onLoad} disabled={!channels.length}>Load insights</Button>
    </div>
    {insights.length ? <InsightsTable rows={insights} /> : <p className="text-sm text-slate-500">No insights loaded.</p>}
    <div className="grid gap-3 rounded-lg border border-slate-200 p-3 sm:grid-cols-2">
      <Field label="Object ID" value={form.object_id} onChange={(v) => setForm({ ...form, object_id: v })} placeholder="Campaign, ad set, or ad ID" />
      <div className="space-y-2"><Label>Object type</Label><select className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" value={form.object_type} onChange={(e) => setForm({ ...form, object_type: e.target.value })}><option value="campaign">Campaign</option><option value="adset">Ad set</option><option value="ad">Ad</option></select></div>
      <div className="space-y-2"><Label>Status</Label><select className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}><option value="">No status change</option><option value="ACTIVE">Active</option><option value="PAUSED">Paused</option><option value="ARCHIVED">Archived</option></select></div>
      <Field label="Daily budget (minor unit)" value={form.daily_budget} onChange={(v) => setForm({ ...form, daily_budget: v })} />
      <Field label="Lifetime budget (minor unit)" value={form.lifetime_budget} onChange={(v) => setForm({ ...form, lifetime_budget: v })} />
      <Field label="Reason" value={form.reason} onChange={(v) => setForm({ ...form, reason: v })} />
      <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={form.confirm} onChange={(e) => setForm({ ...form, confirm: e.target.checked })} />I confirm this audited ad change.</label>
      <Button onClick={onSave} disabled={!form.confirm || !form.object_id.trim()}>Apply ad change</Button>
    </div>
  </CardContent></Card>
}

function prettifyKey(key: string) {
  return key.replace(/[_-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
}

function formatInsightValue(value: unknown) {
  if (value === null || value === undefined || value === '') return '—'
  if (typeof value === 'number') return value.toLocaleString()
  const text = String(value)
  return /^-?\d+(\.\d+)?$/.test(text) ? Number(text).toLocaleString() : text
}

function InsightsTable({ rows }: { rows: MetaInsight[] }) {
  const keys: string[] = []
  for (const row of rows) {
    for (const [key, value] of Object.entries(row)) {
      if (value !== null && typeof value === 'object') continue
      if (!keys.includes(key)) keys.push(key)
    }
    if (keys.length >= 10) break
  }
  const columns = keys.slice(0, 10)
  return (
    <div className="max-h-80 overflow-auto rounded-lg border border-slate-200">
      <table className="w-full text-sm">
        <thead className="sticky top-0 bg-slate-50"><tr className="border-b border-slate-200 text-left text-slate-500">
          {columns.map((key) => <th key={key} className="whitespace-nowrap px-3 py-2 font-medium">{prettifyKey(key)}</th>)}
        </tr></thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={index} className="border-b border-slate-100">
              {columns.map((key) => <td key={key} className="whitespace-nowrap px-3 py-2 text-slate-700">{formatInsightValue(row[key])}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Catalog({ channels, value, onChange, products, product, setProduct, onLoad, onSave }: {
  channels: MetaChannel[]; value: string; onChange: (value: string) => void; products: MetaCatalogProduct[]; product: ProductForm;
  setProduct: Dispatch<SetStateAction<ProductForm>>; onLoad: () => void; onSave: () => void;
}) {
  return <div className="grid gap-5 lg:grid-cols-2">
    <Card><CardHeader><CardTitle>Catalog products</CardTitle><CardDescription>Read products from the connected catalog.</CardDescription></CardHeader><CardContent className="space-y-3">
      <div className="flex flex-wrap gap-2"><select className="rounded-lg border border-slate-200 px-3 py-2 text-sm" value={value} onChange={(e) => onChange(e.target.value)}><option value="">Select catalog</option>{channels.map((c: MetaChannel) => <option key={c.id} value={c.id}>{c.name}</option>)}</select><Button variant="outline" onClick={onLoad} disabled={!channels.length}>Load products</Button></div>
      <div className="max-h-[360px] overflow-auto rounded-lg border border-slate-200">
        <table className="w-full text-sm"><thead><tr className="border-b border-slate-200 text-left text-slate-500"><th className="p-2">Name</th><th className="p-2">Retailer ID</th><th className="p-2">Price</th></tr></thead><tbody>
          {products.length ? products.map((p: MetaCatalogProduct) => <tr key={p.id || p.retailer_id} className="border-b border-slate-100"><td className="p-2">{p.name || '—'}</td><td className="p-2 font-mono text-xs">{p.retailer_id || '—'}</td><td className="p-2">{p.price || '—'}</td></tr>) : <tr><td className="p-4 text-slate-500" colSpan={3}>No products loaded.</td></tr>}
        </tbody></table>
      </div>
    </CardContent></Card>
    <Card><CardHeader><CardTitle>Create/update product</CardTitle><CardDescription>Writes go to Frappe, which calls Meta Graph.</CardDescription></CardHeader><CardContent className="grid gap-3">
      <Field label="Retailer ID" value={product.retailer_id} onChange={(v) => setProduct({ ...product, retailer_id: v })} />
      <Field label="Name" value={product.name} onChange={(v) => setProduct({ ...product, name: v })} />
      <Field label="Price (minor unit)" value={product.price} onChange={(v) => setProduct({ ...product, price: v })} />
      <Field label="Currency" value={product.currency} onChange={(v) => setProduct({ ...product, currency: v })} />
      <Field label="Image URL" value={product.image_url} onChange={(v) => setProduct({ ...product, image_url: v })} />
      <Field label="Product URL" value={product.url} onChange={(v) => setProduct({ ...product, url: v })} />
      <Field label="Reason" value={product.reason} onChange={(v) => setProduct({ ...product, reason: v })} />
      <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={product.confirm} onChange={(e) => setProduct({ ...product, confirm: e.target.checked })} />I confirm this catalog change.</label>
      <Button onClick={onSave} disabled={!product.confirm}>Save product</Button>
    </CardContent></Card>
  </div>
}

function Publish({ channels, value, onChange, form, setForm, onPublish }: {
  channels: MetaChannel[]; value: string; onChange: (value: string) => void; form: PublishForm;
  setForm: Dispatch<SetStateAction<PublishForm>>; onPublish: () => void;
}) {
  const selected = channels.find((c: MetaChannel) => c.id === (value || channels[0]?.id))
  return <Card><CardHeader><CardTitle>Publish content</CardTitle><CardDescription>Publishes a Facebook Page post or Instagram media object through `workshop.api.crm_meta.publish_post`.</CardDescription></CardHeader><CardContent className="grid gap-3 max-w-2xl">
    <div className="space-y-2"><Label>Channel</Label><select className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" value={value} onChange={(e) => onChange(e.target.value)}><option value="">Select Page or Instagram account</option>{channels.map((c: MetaChannel) => <option key={c.id} value={c.id}>{c.type}: {c.name}</option>)}</select></div>
    <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">Selected type: {selected?.type || '—'}</div>
    <div className="space-y-2"><Label>Message / caption</Label><textarea className="min-h-28 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value, caption: e.target.value })} /></div>
    <Field label="Link URL (Facebook)" value={form.link} onChange={(v) => setForm({ ...form, link: v })} />
    <Field label="Image URL" value={form.image_url} onChange={(v) => setForm({ ...form, image_url: v })} />
    <Field label="Reason" value={form.reason} onChange={(v) => setForm({ ...form, reason: v })} />
    <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={form.confirm} onChange={(e) => setForm({ ...form, confirm: e.target.checked })} />I confirm this content should be published.</label>
    <Button onClick={onPublish} disabled={!form.confirm || !channels.length}><Send className="size-4" />Publish</Button>
  </CardContent></Card>
}

type CredMode = 'platform' | 'custom'

const WIZARD_STEPS = ['credentials', 'webhooks', 'discover', 'import'] as const
type WizardStepId = (typeof WIZARD_STEPS)[number]

function Setup({ status, company, profile, setProfile, connection, setConnection, availableAssets, selectedAssets, setSelectedAssets, onSaveProfile, onSaveConnection, onWebhook, onDiscover, onImport, onSubscribe, onSyncHistory, onConnect, onSystemTokenSaved, onModeChange, canEditPlatformApp }: {
  status: MetaIntegrationStatus | null; company: string; profile: ProfileForm; setProfile: Dispatch<SetStateAction<ProfileForm>>;
  connection: ConnectionForm; setConnection: Dispatch<SetStateAction<ConnectionForm>>; availableAssets: MetaAssetOption[];
  selectedAssets: Record<string, boolean>; setSelectedAssets: Dispatch<SetStateAction<Record<string, boolean>>>;
  onSaveProfile: () => void; onSaveConnection: () => void; onWebhook: () => void; onDiscover: () => void; onImport: () => void;
  onSubscribe: (channel: string) => void; onSyncHistory: (channel: string, kind: string) => void; onConnect: () => void;
  onSystemTokenSaved: (message: string) => void; onModeChange: (mode: string) => void;
  canEditPlatformApp: boolean;
}) {
  const [mode, setMode] = useLocalStorageState<CredMode>(`metahub-meta-cred-mode-${company || 'none'}`, 'platform')
  const [manual, setManual] = useState<Record<string, boolean> | null>(null)
  const [guideOpen, setGuideOpen] = useState(false)
  const [showPlatformForm, setShowPlatformForm] = useState(false)
  const [consoleGuide, setConsoleGuide] = useState(false)
  const [verify, setVerify] = useState<MetaVerifyReport | null>(null)
  const [verifying, setVerifying] = useState(false)
  const [verifyError, setVerifyError] = useState<string | null>(null)
  const configurationMode = status?.configurationMode || ''
  // Save-and-start: the activation chain runs right after a system user token is
  // saved, and can be re-run any time from the panel below.
  const activation = useActivation(company, () => { onSystemTokenSaved('Activation complete — channels subscribed and history synced.') })

  async function runVerify() {
    setVerifying(true)
    setVerifyError(null)
    try {
      setVerify(await metaApi.verifyAppSetup({ company }))
    } catch (err) {
      setVerifyError(err instanceof Error ? err.message : 'Verification failed — check the company connection and try again.')
    } finally {
      setVerifying(false)
    }
  }

  const doneMap: Record<WizardStepId, boolean> = {
    credentials: !!(status?.appIdConfigured && status?.loginConfigurationConfigured),
    webhooks: !!status?.webhookTokenConfigured,
    discover: availableAssets.length > 0,
    import: !!(status?.authorizationConfigured || (status?.channels ?? []).length),
  }
  const firstIncomplete = WIZARD_STEPS.find((id) => !doneMap[id])
  const derived = Object.fromEntries(WIZARD_STEPS.map((id) => [id, id === firstIncomplete])) as Record<string, boolean>
  const openMap = manual ?? derived
  const doneCount = WIZARD_STEPS.filter((id) => doneMap[id]).length

  function toggle(id: WizardStepId) {
    setManual((prev) => { const base = prev ?? derived; return { ...base, [id]: !base[id] } })
  }

  return <div className="space-y-3">
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200/70 bg-white/70 px-4 py-2.5 shadow-sm backdrop-blur-xl">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-slate-900">Setup wizard{company ? <span className="font-normal text-slate-500"> · {company}</span> : null}</p>
        <p className="text-xs text-slate-500">{doneCount} of {WIZARD_STEPS.length} steps complete — work top to bottom; finished steps collapse.</p>
      </div>
      <div className="h-2 w-32 overflow-hidden rounded-full bg-slate-200 sm:w-48">
        <div className="h-full rounded-full bg-gradient-to-r from-[#0084ff] to-[#7855ff] transition-all" style={{ width: `${(doneCount / WIZARD_STEPS.length) * 100}%` }} />
      </div>
    </div>

    <div className="rounded-xl border border-slate-200/70 bg-white/70 px-4 py-3 shadow-sm backdrop-blur-xl">
      <div className="mb-2">
        <p className="text-sm font-semibold text-slate-900">Choose how you want to configure MetaHub for {company || 'this company'}</p>
        <p className="text-xs text-slate-500">Saved per company. Every flow — inbox, leads, ads, catalog, publishing — resolves credentials using this choice. Switching modes never deletes stored tokens; resolution falls back channel token → company connection → platform token.</p>
      </div>
      <ConfigurationModeSelector
        modes={status?.configurationModes?.length ? status.configurationModes : FALLBACK_CONFIGURATION_MODES}
        value={configurationMode}
        onChange={onModeChange}
        disabled={!company}
      />
      <CredentialSectionStatus
        company={company}
        connections={status?.connections ?? []}
        channels={status?.channels ?? []}
        configurationMode={configurationMode}
      />
    </div>

    <ActivationPanel company={company} activation={activation} />

    <WizardStep index={1} title="App credentials" hint={mode === 'platform' ? 'Shared Meta app profile' : 'Company-specific app for this connection'} done={doneMap.credentials} open={!!openMap.credentials} onToggle={() => toggle('credentials')}>
      <div className="grid gap-2 sm:grid-cols-2">
        <ModeCard selected={mode === 'platform'} onClick={() => setMode('platform')} title="Platform default app" desc="Set once by a platform administrator; every company reuses it." />
        <ModeCard selected={mode === 'custom'} onClick={() => setMode('custom')} title="Own app for this company" desc="Company-specific App ID, secret, and login configuration." />
      </div>
      {mode === 'platform' ? (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            <ConfigChip done={!!status?.appIdConfigured} label="App ID" />
            <ConfigChip done={!!status?.appSecretConfigured} label="App secret" />
            <ConfigChip done={!!status?.loginConfigurationConfigured} label="Login configuration" />
            <ConfigChip done={!!status?.sharedApp?.embeddedConfigId} label="Embedded signup (optional)" />
          </div>
          {status?.sharedApp ? (
            <div className="grid gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600 sm:grid-cols-3">
              <span className="truncate"><span className="font-semibold text-slate-700">App:</span> {status.sharedApp.name}</span>
              <span className="truncate font-mono"><span className="font-semibold text-slate-700">App ID:</span> {status.sharedApp.appId || '—'}</span>
              <span><span className="font-semibold text-slate-700">Graph:</span> {status.sharedApp.graphApiVersion || '—'}</span>
            </div>
          ) : <p className="text-sm text-slate-500">No shared app profile saved yet.</p>}
          {canEditPlatformApp ? (
            showPlatformForm ? (
              <div className="space-y-3 rounded-lg border border-slate-200 p-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Profile name" value={profile.profileName} onChange={(v: string) => setProfile({ ...profile, profileName: v })} />
                  <Field label="App ID" value={profile.appId} onChange={(v: string) => setProfile({ ...profile, appId: v })} />
                  <Field label="Login configuration ID (General variation)" value={profile.loginConfigurationId} onChange={(v: string) => setProfile({ ...profile, loginConfigurationId: v })} hint="Required. Feeds the “Connect Facebook” OAuth dialog — paste the General variation configuration ID here." />
                  <Field label="Embedded signup configuration ID (WhatsApp variation)" value={profile.embeddedConfigId} onChange={(v: string) => setProfile({ ...profile, embeddedConfigId: v })} optional hint="Optional. Only needed when this company uses WhatsApp Embedded Signup onboarding. Leave blank if it doesn’t." />
                  <Field label="Graph API version" value={profile.graphApiVersion} onChange={(v: string) => setProfile({ ...profile, graphApiVersion: v })} />
                </div>
                <Field label="App secret (write-only)" value={profile.appSecret} onChange={(v: string) => setProfile({ ...profile, appSecret: v })} type="password" />
                <div className="flex gap-2">
                  <Button onClick={onSaveProfile}>Save shared app profile</Button>
                  <Button variant="outline" onClick={() => setShowPlatformForm(false)}>Cancel</Button>
                </div>
              </div>
            ) : (
              <Button variant="outline" onClick={() => setShowPlatformForm(true)}>Edit platform app</Button>
            )
          ) : (
            <p className="text-xs text-slate-500">The shared platform app is managed by a platform administrator.</p>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Connection name" value={connection.name} onChange={(v: string) => setConnection({ ...connection, name: v })} placeholder="Jetour BD · Facebook" />
            <Field label="App ID" value={connection.appId} onChange={(v: string) => setConnection({ ...connection, appId: v })} />
            <Field label="Login configuration ID (General variation)" value={connection.loginConfigurationId} onChange={(v: string) => setConnection({ ...connection, loginConfigurationId: v })} hint="Required. Feeds the “Connect Facebook” OAuth dialog — paste the General variation configuration ID here." />
            <Field label="Embedded signup configuration ID (WhatsApp variation)" value={connection.embeddedConfigId} onChange={(v: string) => setConnection({ ...connection, embeddedConfigId: v })} optional hint="Optional. Only needed when this company uses WhatsApp Embedded Signup onboarding. Leave blank if it doesn’t." />
            <Field label="Graph API version" value={connection.graphApiVersion} onChange={(v: string) => setConnection({ ...connection, graphApiVersion: v })} />
          </div>
          <Field label="App secret (write-only)" value={connection.appSecret} onChange={(v: string) => setConnection({ ...connection, appSecret: v })} type="password" />
          <div className="flex flex-wrap items-center gap-2">
            <Button onClick={onSaveConnection}>Save company connection</Button>
            <Button variant="outline" onClick={() => setConsoleGuide(true)}>
              <ExternalLink className="size-4" /> How do I set up my own Meta app?
            </Button>
          </div>
          <p className="text-xs text-slate-500">Company-specific credentials take precedence for this company&apos;s OAuth connections. The login configuration ID (General variation) is what the “Connect Facebook” dialog uses; the embedded signup configuration ID is optional and only feeds WhatsApp Embedded Signup onboarding — leave it blank if this company does not use that flow.</p>
        </div>
      )}
    </WizardStep>

    <WizardStep index={2} title="Webhooks & callback" hint={status?.webhookTokenConfigured ? 'Verify token saved' : 'Callback URL, verify token'} done={doneMap.webhooks} open={!!openMap.webhooks} onToggle={() => toggle('webhooks')}>
      <div className="grid gap-2 text-sm">
        <Row label="Callback URL" value={status?.callbackUrl || '—'} mono />
        <Row label="Lead webhook URL" value={status?.leadWebhookUrl || '—'} mono />
        <Row label="Last webhook event" value={status?.webhookHealth?.lastEventAt || 'No event recorded'} />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={onWebhook}>Generate webhook verify token</Button>
      </div>
      <p className="text-xs text-slate-500">Generate the token, then paste the callback URL and verify token into your Meta App dashboard → Webhooks, and subscribe to the message and lead fields.</p>
    </WizardStep>

    <WizardStep index={3} title="Discover assets" hint={availableAssets.length ? `${availableAssets.length} assets found` : 'Pages, WhatsApp numbers, ad accounts, catalogs'} done={doneMap.discover} open={!!openMap.discover} onToggle={() => toggle('discover')}>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={onDiscover}>Discover available assets</Button>
      </div>
      {availableAssets.length ? <div className="max-h-56 overflow-auto rounded-lg border border-slate-200 p-2">{availableAssets.map((a: MetaAssetOption) => <label key={`${a.type}-${a.id}`} className="flex items-center gap-2 rounded px-2 py-1 text-sm hover:bg-slate-50"><input type="checkbox" checked={!!selectedAssets[a.id]} onChange={(e) => setSelectedAssets({ ...selectedAssets, [a.id]: e.target.checked })} /><span className="font-medium">{a.name || a.id}</span><span className="text-xs text-slate-500">{a.type}</span></label>)}</div> : <p className="text-sm text-slate-500">No discovered assets loaded. Discover requires an authorized connection — complete step 4&apos;s Connect Facebook first if nothing comes back.</p>}
    </WizardStep>

    <WizardStep index={4} title="Connect, import & channels" hint={configurationMode === 'system_user_token' ? (status?.systemTokenConfigured ? 'System user token active' : 'Paste a system user token') : configurationMode === 'manual_assets' ? 'Per-asset tokens' : status?.authorizationConfigured || (status?.channels ?? []).length ? 'Authorized' : 'Choose how this company connects'} done={doneMap.import} open={!!openMap.import} onToggle={() => toggle('import')}>
      <div className="space-y-3">
        {configurationMode === 'system_user_token' ? (
          <SystemUserTokenPanel company={company} channels={status?.channels ?? []} tokenConfigured={!!status?.systemTokenConfigured} canManage={canEditPlatformApp} onSaved={(message: string, cleared?: boolean) => { onSystemTokenSaved(message); if (!cleared) void activation.start() }} />
        ) : configurationMode === 'manual_assets' ? (
          <ManualAssetPanel company={company} channels={status?.channels ?? []} onSaved={onSystemTokenSaved} />
        ) : (
          <div className="space-y-2">
            <div className="flex flex-wrap gap-2">
              <Button onClick={onConnect}>Connect Facebook</Button>
              <Button variant="outline" onClick={onImport} disabled={!Object.values(selectedAssets).some(Boolean)}>Import selected assets</Button>
            </div>
            <p className="text-xs text-slate-500">Connect opens Facebook&apos;s consent dialog for this company; after approval the token is stored server-side and assets sync automatically. Facebook Login for Business requires the app to be in Live mode — Development apps always deny the dialog.</p>
          </div>
        )}
      {(status?.channels ?? []).length ? (
        <div className="space-y-2">
          <p className="text-sm font-medium text-slate-900">Connected channels</p>
          {(status?.channels ?? []).map((c: MetaChannel) => <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm"><div><p className="font-medium text-slate-900">{c.name}</p><p className="text-xs text-slate-500">{c.type} · {c.status} · {c.externalId}</p></div><div className="flex gap-2"><Button size="sm" variant="outline" onClick={() => onSubscribe(c.id)}>Subscribe</Button><Button size="sm" variant="outline" onClick={() => onSyncHistory(c.id, c.type === 'WhatsApp Business Account' ? 'chats' : 'posts')}>Sync history</Button></div></div>)}
        </div>
      ) : <p className="text-sm text-slate-500">No channels yet — connect an account and import assets to populate this list.</p>}
      </div>
    </WizardStep>

    <div className="rounded-xl border border-slate-200/70 bg-white/70 px-4 py-3 shadow-sm backdrop-blur-xl">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-slate-900">Live verification against Meta</p>
          <p className="text-xs text-slate-500">{verify ? `Last check ${verify.checkedAt}` : 'Confirms app credentials, webhook subscriptions, and granted scopes directly with the Graph API — this is how you verify which console steps are genuinely done.'}</p>
        </div>
        <Button variant="outline" size="sm" onClick={runVerify} disabled={verifying}>
          <RefreshCw className={`size-3.5 ${verifying ? 'animate-spin' : ''}`} />{verify ? 'Re-run checks' : 'Run checks'}
        </Button>
      </div>
      {verifyError ? <p className="mt-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{verifyError}</p> : null}
      {verify ? (
        <div className="mt-2 space-y-1.5">
          {verify.checks.map((check) => <VerifyRow key={check.id} check={check} />)}
        </div>
      ) : null}
    </div>

    <div className="rounded-xl border border-slate-200/70 bg-white/70 shadow-sm backdrop-blur-xl">
      <button type="button" className="flex w-full items-center gap-3 px-4 py-3 text-left" onClick={() => setGuideOpen((v) => !v)} aria-expanded={guideOpen}>
        <span className="min-w-0 flex-1 text-sm font-semibold text-slate-900">Platform guidance & checklist</span>
        <Badge variant="outline">{status?.setupSteps?.filter((s) => s.ready).length ?? 0}/{status?.setupSteps?.length ?? 0} ready</Badge>
        <ChevronDown className={`size-4 shrink-0 text-slate-400 transition ${guideOpen ? 'rotate-180' : ''}`} />
      </button>
      {guideOpen ? <div className="border-t border-slate-100 px-4 py-3"><CompanySetupGuide status={status} company={company} /></div> : null}
    </div>

    <DevConsoleGuide open={consoleGuide} onOpenChange={setConsoleGuide} callbackUrl={status?.callbackUrl} company={company} />
  </div>
}

function WizardStep({ index, title, hint, done, open, onToggle, children }: { index: number; title: string; hint: string; done: boolean; open: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <div className={`overflow-hidden rounded-xl border transition ${done ? 'border-emerald-200 bg-emerald-50/40' : 'border-slate-200/70 bg-white/80 shadow-sm backdrop-blur-xl'}`}>
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full items-center gap-3 px-4 py-3 text-left">
        <span className={`flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${done ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
          {done ? <CheckCircle2 className="size-4" /> : index}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-slate-900">{title}</span>
          {!open ? <span className="block truncate text-xs text-slate-500">{hint}</span> : null}
        </span>
        <ChevronDown className={`size-4 shrink-0 text-slate-400 transition ${open ? 'rotate-180' : ''}`} />
      </button>
      {open ? <div className="space-y-3 border-t border-slate-100 px-4 py-3">{children}</div> : null}
    </div>
  )
}

function VerifyRow({ check }: { check: MetaVerifyCheck }) {
  const tone = check.status === 'ok' ? 'text-emerald-600' : check.status === 'fail' ? 'text-red-600' : check.status === 'warn' ? 'text-amber-600' : 'text-slate-400'
  const icon = check.status === 'ok' ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" /> : check.status === 'fail' ? <XCircle className="mt-0.5 size-4 shrink-0 text-red-600" /> : check.status === 'warn' ? <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" /> : <Circle className="mt-0.5 size-4 shrink-0 text-slate-400" />
  return (
    <div className="flex items-start gap-2 rounded-lg border border-slate-100 bg-white px-3 py-2 text-sm">
      {icon}
      <div className="min-w-0 flex-1">
        <p className="font-medium text-slate-800">{check.label} <span className={`text-xs font-semibold uppercase ${tone}`}>· {check.status}</span></p>
        <p className="text-xs text-slate-500">{check.detail}{check.expected ? <span className="text-slate-400"> ({check.expected})</span> : null}</p>
      </div>
    </div>
  )
}

function ModeCard({ selected, onClick, title, desc }: { selected: boolean; onClick: () => void; title: string; desc: string }) {
  return (
    <button type="button" onClick={onClick} className={`rounded-xl border p-3 text-left transition ${selected ? 'border-indigo-300 bg-indigo-50/70 ring-1 ring-indigo-200' : 'border-slate-200 bg-white hover:border-slate-300'}`} aria-pressed={selected}>
      <p className="text-sm font-semibold text-slate-900">{title}</p>
      <p className="mt-0.5 text-xs text-slate-500">{desc}</p>
    </button>
  )
}

function ConfigChip({ done, label }: { done: boolean; label: string }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium ${done ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-slate-200 bg-white text-slate-500'}`}>
      {done ? <CheckCircle2 className="size-3" /> : <Circle className="size-3" />}{label}
    </span>
  )
}

function Field({ label, value, onChange, placeholder, type = 'text', hint, optional = false }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; type?: string; hint?: string; optional?: boolean }) {
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <Label>{label}</Label>
        {optional ? <span className="rounded-full border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-slate-500">Optional</span> : null}
      </div>
      <Input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} type={type} />
      {hint ? <p className="text-xs text-slate-500">{hint}</p> : null}
    </div>
  )
}
