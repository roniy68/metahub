'use client'

import { useCallback, useEffect, useMemo, useState, type ComponentType } from 'react'
import { ArrowRightLeft, BadgeCheck, ChevronLeft, MessageSquare, MessagesSquare, Phone, RefreshCcw, Save, Search, Tag, UserRound, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { CallDialog } from '@/components/meta/call-dialog'
import { ListRowsSkeleton } from '@/components/meta/page-skeletons'
import { InstagramGlyph, MessengerGlyph } from '@/components/meta/channel-glyphs'
import { getApiErrorMessage } from '@/lib/api/client'
import { metaApi } from '@/lib/meta/client'
import { useSessionUser } from '@/components/auth/session-provider'
import type { MetaChannel, MetaContact, MetaContactDetail } from '@/lib/types'

/**
 * Contacts page — WhatsApp-desktop fixed-pane pattern (same contract as ChatInbox):
 * - Left pane: fixed header (title, search, channel filter chips) + scrollable contact list.
 * - Right pane: fixed profile header + scrollable detail sections + fixed action footer.
 * - Below `lg` the panes become one screen at a time with a back button.
 *
 * The detail pane is the contact → lead → deal entry point: "Create CRM Lead"
 * converts through the company-scoped backend endpoint, and the linked CRM Lead
 * funnel status is surfaced as soon as it exists.
 */

type BucketKey = 'whatsapp' | 'messenger' | 'instagram' | 'other'

const BUCKETS: Record<BucketKey, { label: string; icon: ComponentType<{ className?: string }>; activeChip: string; badge: string }> = {
  whatsapp: { label: 'WhatsApp', icon: MessagesSquare, activeChip: 'border-emerald-500 bg-emerald-500 text-white', badge: 'text-emerald-600' },
  messenger: { label: 'Messenger', icon: MessengerGlyph, activeChip: 'border-sky-500 bg-sky-500 text-white', badge: 'text-sky-600' },
  instagram: { label: 'Instagram', icon: InstagramGlyph, activeChip: 'border-fuchsia-500 bg-fuchsia-500 text-white', badge: 'text-fuchsia-600' },
  other: { label: 'Other', icon: MessageSquare, activeChip: 'border-slate-700 bg-slate-700 text-white', badge: 'text-slate-500' },
}
const BUCKET_ORDER: BucketKey[] = ['whatsapp', 'messenger', 'instagram', 'other']

function hashCode(s: string): number {
  let h = 0
  for (let i = 0; i < s.length; i += 1) h = (h * 31 + s.charCodeAt(i)) | 0
  return Math.abs(h)
}

function initialsOf(name?: string | null): string {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return ''
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase()
}

const AVATAR_COLORS = ['bg-indigo-500', 'bg-emerald-500', 'bg-amber-500', 'bg-rose-500', 'bg-sky-500', 'bg-violet-500', 'bg-teal-500', 'bg-orange-500']

/** Resolve a contact's channel to a bucket via the connected-channels list, with string heuristics as fallback. */
function bucketKeyOf(contact: MetaContact, channels: MetaChannel[]): BucketKey {
  const ch = channels.find((c) => c.id === contact.channel || c.name === contact.channel || c.externalId === contact.channel)
  const type = ch?.type || contact.channel || ''
  if (/whatsapp/i.test(type)) return 'whatsapp'
  if (/instagram/i.test(type)) return 'instagram'
  if (/messenger|facebook page/i.test(type)) return 'messenger'
  return 'other'
}

function timeOf(iso?: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

function dayLabel(iso?: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const now = new Date()
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const startOfDay = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const diffDays = Math.round((startOfToday - startOfDay) / 86_400_000)
  if (diffDays === 0) return `Today ${timeOf(iso)}`
  if (diffDays === 1) return `Yesterday ${timeOf(iso)}`
  if (diffDays < 7) return d.toLocaleDateString([], { weekday: 'long' })
  return d.toLocaleDateString([], { day: 'numeric', month: 'short' })
}

function ContactAvatar({ contact, channels, size = 'md' }: { contact: MetaContact; channels: MetaChannel[]; size?: 'sm' | 'md' | 'lg' }) {
  const seed = `${contact.displayName || ''}${contact.phone || ''}${contact.externalUserId || contact.contactKey}`
  const color = AVATAR_COLORS[hashCode(seed) % AVATAR_COLORS.length]
  const label = initialsOf(contact.displayName) || (contact.phone || '').replace(/\D/g, '').slice(-2) || '?'
  const bucket = BUCKETS[bucketKeyOf(contact, channels)] ?? BUCKETS.other
  const BucketIcon = bucket.icon
  const dim = size === 'lg' ? 'size-12' : size === 'sm' ? 'size-8' : 'size-10'
  const iconDim = size === 'lg' ? 'size-4' : size === 'sm' ? 'size-2.5' : 'size-3'
  return (
    <span className="relative inline-flex shrink-0">
      <span className={`flex ${dim} items-center justify-center rounded-full text-sm font-bold text-white ${color}`}>{label}</span>
      <span className="absolute -bottom-0.5 -right-0.5 rounded-full bg-white p-px shadow-sm">
        <BucketIcon className={`${iconDim} ${bucket.badge}`} />
      </span>
    </span>
  )
}

function StatTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
      <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">{label}</p>
      <p className="mt-0.5 truncate text-sm font-semibold text-slate-800" title={value}>{value || '—'}</p>
    </div>
  )
}

function LeadStatusChip({ status }: { status?: string | null }) {
  const s = (status || 'New').toLowerCase()
  const tone = s === 'converted' || s === 'won' ? 'bg-emerald-100 text-emerald-700' : s === 'lost' || s === 'do not convert' ? 'bg-rose-100 text-rose-700' : s === 'open' || s === 'engaged' || s === 'qualified' ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-100 text-slate-600'
  return <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${tone}`}>{status || 'New'}</span>
}

export function ContactsClient() {
  const user = useSessionUser()
  const canManage = !!user && (user.isAdministrator || user.isWorkshopAdmin || user.roles.includes('Meta Manager'))
  const [rows, setRows] = useState<MetaContact[]>([])
  const [channels, setChannels] = useState<MetaChannel[]>([])
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<'all' | BucketKey>('all')
  /** Active list-level tag filter (server-side via contacts(tag=...)). Accumulates as tags are seen. */
  const [tagFilter, setTagFilter] = useState('')
  const [knownTags, setKnownTags] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [selectedId, setSelectedId] = useState('')
  const [detail, setDetail] = useState<MetaContactDetail | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [converting, setConverting] = useState(false)
  const [saving, setSaving] = useState(false)
  // Editable identity form for the selected contact (manager-only surface).
  const [form, setForm] = useState({ displayName: '', phone: '', email: '', notes: '' })
  const [tags, setTags] = useState<string[]>([])
  const [tagDraft, setTagDraft] = useState('')
  /** Contact whose click-to-call dialog is open. */
  const [callTarget, setCallTarget] = useState<MetaContact | null>(null)
  const [callEpoch, setCallEpoch] = useState(0)

  const load = useCallback(async (term: string, tag?: string) => {
    setLoading(true)
    setError('')
    try {
      const res = await metaApi.inboxContacts({ page: 1, page_size: 100, search: term || undefined, tag: tag || undefined })
      const data = res.data ?? []
      setRows(data)
      if (data.length) {
        setKnownTags((prev) => {
          const seen = new Set(prev)
          for (const row of data) for (const t of row.tags ?? []) if (t && !seen.has(t)) seen.add(t)
          const next = [...seen].sort((a, b) => a.localeCompare(b))
          return next.length === prev.length ? prev : next
        })
      }
    } catch (err) { setError(getApiErrorMessage(err)) } finally { setLoading(false) }
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => { void load(search, tagFilter) }, 300)
    return () => clearTimeout(timer)
  }, [load, search, tagFilter])

  // Channel identity map for avatar badges and filter chips.
  useEffect(() => {
    metaApi.status().then((s) => setChannels(s?.channels ?? [])).catch(() => setChannels([]))
  }, [])

  const loadDetail = useCallback(async (id: string) => {
    setDetailLoading(true)
    try {
      const res = await metaApi.contactDetail(id)
      setDetail(res)
      setForm({ displayName: res?.contact?.displayName ?? '', phone: res?.contact?.phone ?? '', email: res?.contact?.email ?? '', notes: res?.contact?.notes ?? '' })
      setTags(res?.contact?.tags ?? [])
    } catch (err) {
      setDetail(null)
      setError(getApiErrorMessage(err))
    } finally { setDetailLoading(false) }
  }, [])

  // Load the selected contact's full detail whenever the selection changes.
  useEffect(() => {
    if (!selectedId) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setDetail(null)
      return
    }
    void loadDetail(selectedId)
  }, [selectedId, loadDetail])

  const bucketCounts = useMemo(() => {
    const counts = new Map<string, number>()
    for (const r of rows) {
      const key = bucketKeyOf(r, channels)
      counts.set(key, (counts.get(key) ?? 0) + 1)
    }
    return counts
  }, [rows, channels])

  const activeBuckets = BUCKET_ORDER.filter((key) => (bucketCounts.get(key) ?? 0) > 0)

  const visibleRows = useMemo(() => {
    const term = search.trim().toLowerCase()
    return rows.filter((r) => {
      if (filter !== 'all' && bucketKeyOf(r, channels) !== filter) return false
      if (!term) return true
      const hay = `${r.displayName ?? ''} ${r.phone ?? ''} ${r.email ?? ''} ${r.externalUserId ?? ''} ${(r.tags ?? []).join(' ')}`.toLowerCase()
      return hay.includes(term)
    })
  }, [rows, filter, search, channels])

  const selected = detail?.contact ?? null

  async function saveIdentity() {
    if (!selected) return
    setSaving(true)
    setError('')
    try {
      await metaApi.saveContact({
        id: selected.id,
        channel: selected.channel,
        external_user_id: selected.externalUserId ?? '',
        company: selected.company,
        display_name: form.displayName,
        phone: form.phone,
        email: form.email,
        notes: form.notes,
      })
      setNotice('Contact saved.')
      await load(search, tagFilter)
      await loadDetail(selected.id)
    } catch (err) { setError(getApiErrorMessage(err)) } finally { setSaving(false) }
  }

  async function saveTags(next: string[]) {
    if (!selected) return
    const clean = next.map((t) => t.trim()).filter(Boolean)
    setTags(clean)
    try {
      await metaApi.setContactTags({ contact: selected.id, tags: clean })
      setNotice('Tags updated.')
      await load(search, tagFilter)
    } catch (err) {
      setTags(detail?.contact?.tags ?? [])
      setError(getApiErrorMessage(err))
    }
  }

  function addTag() {
    const value = tagDraft.trim()
    if (!value || tags.includes(value)) { setTagDraft(''); return }
    setTagDraft('')
    void saveTags([...tags, value])
  }

  async function convertToLead() {
    if (!selected) return
    setConverting(true)
    setError('')
    try {
      const result = await metaApi.convertContactToLead(selected.id)
      setNotice(result.created ? 'CRM Lead created and linked to this contact.' : 'This contact already has a CRM Lead.')
      await load(search, tagFilter)
      await loadDetail(selected.id)
    } catch (err) { setError(getApiErrorMessage(err)) } finally { setConverting(false) }
  }

  return (
    <div className="flex h-[calc(100svh-15rem)] min-h-[420px] overflow-hidden rounded-xl border border-slate-200/70 bg-white shadow-sm lg:h-full">
      {/* ── Contact list pane (fixed header, scrollable list) ── */}
      <aside className={`${selected ? 'hidden lg:flex' : 'flex'} w-full min-w-0 flex-col border-slate-200 lg:w-[340px] lg:shrink-0 lg:border-r`}>
        <div className="shrink-0 space-y-2 border-b border-slate-200 p-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <p className="text-sm font-bold text-slate-900">Contacts</p>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-500">{visibleRows.length}</span>
            </div>
            <Button size="sm" variant="outline" onClick={() => void load(search)} disabled={loading} aria-label="Refresh contacts">
              <RefreshCcw className={loading ? 'size-4 animate-spin' : 'size-4'} />
            </Button>
          </div>
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <Input className="h-9 rounded-full border-none bg-slate-100 pl-8 text-sm" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search contacts" />
          </div>
          {activeBuckets.length > 1 ? (
            <div className="flex gap-1.5 overflow-x-auto pb-0.5" role="tablist" aria-label="Filter contacts by channel">
              <button type="button" role="tab" aria-selected={filter === 'all'} onClick={() => setFilter('all')} className={`shrink-0 rounded-full border px-2.5 py-1 text-xs font-medium transition ${filter === 'all' ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'}`}>
                All<span className="ml-1 opacity-60">{rows.length}</span>
              </button>
              {activeBuckets.map((key) => {
                const bucket = BUCKETS[key]
                const Icon = bucket.icon
                const active = filter === key
                return (
                  <button key={key} type="button" role="tab" aria-selected={active} onClick={() => setFilter(key)} className={`shrink-0 rounded-full border px-2.5 py-1 text-xs font-medium transition ${active ? bucket.activeChip : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'}`}>
                    <Icon className="mr-1 inline size-3 align-[-2px]" />{bucket.label}<span className="ml-1 opacity-60">{bucketCounts.get(key)}</span>
                  </button>
                )
              })}
            </div>
          ) : null}
          {knownTags.length > 1 ? (
            <div className="flex gap-1.5 overflow-x-auto pb-0.5" role="tablist" aria-label="Filter contacts by tag">
              <button type="button" role="tab" aria-selected={!tagFilter} onClick={() => setTagFilter('')} className={`shrink-0 rounded-full border px-2.5 py-1 text-xs font-medium transition ${!tagFilter ? 'border-indigo-500 bg-indigo-500 text-white' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'}`}>
                <Tag className="mr-1 inline size-3 align-[-2px]" />All tags
              </button>
              {knownTags.map((tag) => {
                const active = tagFilter === tag
                return (
                  <button key={tag} type="button" role="tab" aria-selected={active} onClick={() => setTagFilter(active ? '' : tag)} className={`max-w-[140px] shrink-0 truncate rounded-full border px-2.5 py-1 text-xs font-medium transition ${active ? 'border-indigo-500 bg-indigo-500 text-white' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'}`}>
                    {tag}
                  </button>
                )
              })}
            </div>
          ) : null}
          {error ? <p className="rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs text-rose-600">{error}</p> : null}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          {loading && !visibleRows.length ? (
            <ListRowsSkeleton rows={8} className="p-3" />
          ) : visibleRows.length ? (
            visibleRows.map((row) => {
              const active = selectedId === row.id
              return (
                <button key={row.id} type="button" onClick={() => setSelectedId(row.id)} className={`flex w-full items-center gap-3 border-b border-slate-100 px-3 py-2.5 text-left transition ${active ? 'bg-indigo-50/70' : 'hover:bg-slate-50'}`}>
                  <ContactAvatar contact={row} channels={channels} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-semibold text-slate-900">{row.displayName || row.phone || row.email || row.externalUserId || row.contactKey}</span>
                      <span className="shrink-0 text-[11px] text-slate-400">{dayLabel(row.lastSeenAt)}</span>
                    </span>
                    <span className="mt-0.5 flex items-center justify-between gap-2">
                      <span className="truncate text-xs text-slate-500">{row.phone || row.email || `ID: ${row.externalUserId || '—'}`}</span>
                      {row.crmLead ? <BadgeCheck className="size-3.5 shrink-0 text-indigo-500" aria-label="Has CRM Lead" /> : null}
                    </span>
                    {row.tags?.length ? (
                      <span className="mt-1 flex flex-wrap gap-1">
                        {row.tags.slice(0, 3).map((tag) => (
                          <span key={tag} className="rounded-full bg-slate-100 px-1.5 py-px text-[10px] font-medium text-slate-500">{tag}</span>
                        ))}
                        {row.tags.length > 3 ? <span className="text-[10px] text-slate-400">+{row.tags.length - 3}</span> : null}
                      </span>
                    ) : null}
                  </span>
                </button>
              )
            })
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center">
              <UserRound className="size-8 text-slate-300" />
              <p className="text-sm text-slate-500">{rows.length ? 'No contacts match the current filter.' : 'No contacts yet. Webhooks will populate this list as people message your channels.'}</p>
            </div>
          )}
        </div>
      </aside>

      {/* ── Detail pane (fixed header, scrollable content, fixed footer actions) ── */}
      <section className={`${selected ? 'flex' : 'hidden lg:flex'} min-w-0 flex-1 flex-col`}>
        <header className="flex shrink-0 items-center gap-2.5 border-b border-slate-200 bg-slate-50 px-3 py-2">
          {selected ? (
            <>
              <button type="button" onClick={() => setSelectedId('')} className="rounded-full p-1 text-slate-500 transition hover:bg-slate-200 lg:hidden" aria-label="Back to contact list">
                <ChevronLeft className="size-5" />
              </button>
              <ContactAvatar contact={selected} channels={channels} size="lg" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-slate-900">{selected.displayName || selected.phone || selected.email || selected.externalUserId || selected.contactKey}</p>
                <p className="truncate text-xs text-slate-500">
                  {BUCKETS[bucketKeyOf(selected, channels)].label}
                  {selected.branch ? ` · ${selected.branch}` : ''}
                  {' · '}consent: {selected.consentStatus || 'Unknown'}
                </p>
              </div>
              {selected.phone ? (
                <Button size="sm" variant="outline" onClick={() => { setCallTarget(selected); setCallEpoch((e) => e + 1) }}>
                  <Phone className="size-4" />Call
                </Button>
              ) : null}
              {canManage && !detail?.crmLead ? (
                <Button size="sm" onClick={() => void convertToLead()} disabled={converting}>
                  <ArrowRightLeft className={converting ? 'size-4 animate-spin' : 'size-4'} />{converting ? 'Converting…' : 'Create CRM Lead'}
                </Button>
              ) : null}
            </>
          ) : (
            <p className="text-sm text-slate-500">Select a contact to see their full profile</p>
          )}
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto bg-slate-50/60 p-3 sm:p-4">
          {selected ? (
            detailLoading && !detail ? (
              <p className="text-sm text-slate-500">Loading contact profile…</p>
            ) : detail ? (
              <div className="space-y-4">
                {notice ? (
                  <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
                    <span>{notice}</span>
                    <button type="button" onClick={() => setNotice('')} className="rounded-full p-0.5 hover:bg-emerald-100" aria-label="Dismiss notice"><X className="size-3.5" /></button>
                  </div>
                ) : null}

                {/* Stats */}
                <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
                  <StatTile label="First seen" value={dayLabel(selected.firstSeenAt) || '—'} />
                  <StatTile label="Last seen" value={dayLabel(selected.lastSeenAt) || '—'} />
                  <StatTile label="Conversations" value={String(detail.conversations?.length ?? 0)} />
                  <StatTile label="Messages" value={String(detail.messages?.length ?? 0)} />
                </div>

                {/* CRM funnel */}
                <div className="rounded-xl border border-slate-200 bg-white p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold uppercase tracking-wide text-slate-400">CRM funnel</p>
                    {detail.crmLead ? <LeadStatusChip status={detail.crmLead.status} /> : null}
                  </div>
                  {detail.crmLead ? (
                    <div className="mt-2 space-y-1 text-sm">
                      <p className="font-semibold text-slate-800">{detail.crmLead.leadName || detail.crmLead.id}</p>
                      <p className="text-xs text-slate-500">
                        {detail.crmLead.owner ? `Owner: ${detail.crmLead.owner}` : 'No owner assigned'}
                        {detail.crmLead.mobileNo ? ` · ${detail.crmLead.mobileNo}` : ''}
                        {detail.crmLead.email ? ` · ${detail.crmLead.email}` : ''}
                        {detail.crmLead.source ? ` · source: ${detail.crmLead.source}` : ''}
                      </p>
                      {detail.deals?.length ? (
                        <ul className="mt-1.5 space-y-1">
                          {detail.deals.map((deal) => (
                            <li key={deal.id} className="flex flex-wrap items-center gap-2 rounded-lg bg-emerald-50/60 px-2.5 py-1 text-xs">
                              <span className="font-semibold text-slate-700">{deal.organization || deal.id}</span>
                              <LeadStatusChip status={deal.status} />
                              {deal.owner ? <span className="text-slate-500">Owner: {deal.owner}</span> : null}
                              {deal.probability != null ? <span className="text-slate-400">{deal.probability}%</span> : null}
                              {deal.closeDate ? <span className="text-slate-400">close {deal.closeDate.slice(0, 10)}</span> : null}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="mt-1.5 text-[11px] text-slate-400">No deal yet — lead → deal conversion continues in Frappe CRM.</p>
                      )}
                    </div>
                  ) : (
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs text-slate-500">Turn this contact into a CRM Lead to start the lead → deal funnel. Duplicates are detected by Meta sender ID and phone.</p>
                      {canManage ? (
                        <Button size="sm" onClick={() => void convertToLead()} disabled={converting}>
                          <ArrowRightLeft className={converting ? 'size-4 animate-spin' : 'size-4'} />{converting ? 'Converting…' : 'Create CRM Lead'}
                        </Button>
                      ) : null}
                    </div>
                  )}
                </div>

                {/* Identity + notes (manager-only editing) */}
                {canManage ? (
                  <div className="rounded-xl border border-slate-200 bg-white p-3">
                    <p className="text-xs font-bold uppercase tracking-wide text-slate-400">Identity</p>
                    <div className="mt-2 grid gap-2 sm:grid-cols-3">
                      <Input placeholder="Display name" value={form.displayName} onChange={(e) => setForm((s) => ({ ...s, displayName: e.target.value }))} />
                      <Input placeholder="Phone" value={form.phone} onChange={(e) => setForm((s) => ({ ...s, phone: e.target.value }))} />
                      <Input placeholder="Email" value={form.email} onChange={(e) => setForm((s) => ({ ...s, email: e.target.value }))} />
                    </div>
                    <Textarea className="mt-2 min-h-[64px] text-sm" placeholder="Notes (internal)" value={form.notes} onChange={(e) => setForm((s) => ({ ...s, notes: e.target.value }))} />
                    <div className="mt-2 flex justify-end">
                      <Button size="sm" onClick={() => void saveIdentity()} disabled={saving}><Save className="size-4" />Save changes</Button>
                    </div>
                  </div>
                ) : null}

                {/* Tags */}
                <div className="rounded-xl border border-slate-200 bg-white p-3">
                  <div className="flex items-center gap-1.5">
                    <Tag className="size-3.5 text-slate-400" />
                    <p className="text-xs font-bold uppercase tracking-wide text-slate-400">Tags</p>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    {tags.map((tag) => (
                      <span key={tag} className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700">
                        {tag}
                        {canManage ? (
                          <button type="button" onClick={() => void saveTags(tags.filter((t) => t !== tag))} className="rounded-full p-px hover:bg-indigo-100" aria-label={`Remove tag ${tag}`}>
                            <X className="size-3" />
                          </button>
                        ) : null}
                      </span>
                    ))}
                    {!tags.length ? <p className="text-xs text-slate-400">No tags yet.</p> : null}
                    {canManage ? (
                      <Input
                        className="h-7 max-w-[160px] rounded-full text-xs"
                        placeholder="+ add tag"
                        value={tagDraft}
                        onChange={(e) => setTagDraft(e.target.value)}
                        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addTag() } }}
                        onBlur={() => { if (tagDraft.trim()) addTag() }}
                      />
                    ) : null}
                  </div>
                </div>

                {/* Conversations */}
                <div className="rounded-xl border border-slate-200 bg-white p-3">
                  <p className="text-xs font-bold uppercase tracking-wide text-slate-400">Conversations</p>
                  {detail.conversations?.length ? (
                    <ul className="mt-2 space-y-1.5">
                      {detail.conversations.map((conv) => (
                        <li key={conv.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-100 px-2.5 py-1.5 text-sm">
                          <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${conv.status === 'Open' ? 'bg-emerald-100 text-emerald-700' : conv.status === 'Resolved' ? 'bg-slate-100 text-slate-500' : 'bg-amber-100 text-amber-700'}`}>{conv.status}</span>
                          <span className="min-w-0 flex-1 truncate text-xs text-slate-600">{conv.lastMessage || `${conv.channelType || conv.channel}`}</span>
                          <span className="shrink-0 text-[11px] text-slate-400">{conv.messageCount} msgs · {dayLabel(conv.lastMessageAt)}</span>
                          {conv.assignedTo ? <span className="shrink-0 text-[11px] text-slate-400">→ {conv.assignedTo}</span> : null}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2 text-xs text-slate-400">No conversations materialized for this contact yet.</p>
                  )}
                </div>

                {/* Message history */}
                <div className="rounded-xl border border-slate-200 bg-white p-3">
                  <p className="text-xs font-bold uppercase tracking-wide text-slate-400">Recent messages</p>
                  {detail.messages?.length ? (
                    <div className="mt-2 max-h-72 space-y-1.5 overflow-y-auto pr-1">
                      {detail.messages.map((m) => (
                        <div key={m.id} className={`flex ${m.direction === 'Outbound' ? 'justify-end' : 'justify-start'}`}>
                          <div className={`max-w-[85%] rounded-xl px-3 py-1.5 text-sm shadow-sm ${m.direction === 'Outbound' ? 'bg-emerald-50 text-slate-900' : 'bg-slate-100 text-slate-900'}`}>
                            <p className="whitespace-pre-wrap break-words">{m.text || (m.messageType && m.messageType !== 'text' ? `(${m.messageType})` : '(no text)')}</p>
                            <p className="mt-0.5 text-right text-[10px] text-slate-400">{dayLabel(m.sentAt)}{m.ai ? ' · AI' : ''}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-2 text-xs text-slate-400">No stored messages yet.</p>
                  )}
                </div>
              </div>
            ) : (
              <p className="text-sm text-slate-500">This contact could not be loaded.</p>
            )
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center">
              <UserRound className="size-8 text-slate-300" />
              <p className="text-sm text-slate-500">Select a contact from the list to see their full profile, tags, conversations, and CRM funnel.</p>
            </div>
          )}
        </div>
      </section>

      <CallDialog
        key={callEpoch}
        open={!!callTarget}
        onOpenChange={(open) => { if (!open) setCallTarget(null) }}
        phone={callTarget?.phone}
        label={callTarget?.displayName || callTarget?.externalUserId || null}
      />
    </div>
  )
}