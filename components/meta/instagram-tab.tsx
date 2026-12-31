'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { AlertTriangle, CloudDownload, ExternalLink, Image as ImageIcon, RefreshCw } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { metaApi } from '@/lib/meta/client'
import { InstagramGlyph } from '@/components/meta/channel-glyphs'
import type { MetaChannel, MetaInstagramAccount, MetaInstagramMedia } from '@/lib/types'

function count(value?: number | null) {
  if (value === undefined || value === null) return '—'
  if (value < 1000) return String(value)
  if (value < 1_000_000) return `${(value / 1000).toFixed(value < 10_000 ? 1 : 0).replace(/\.0$/, '')}K`
  return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`
}

function when(value?: string) {
  if (!value) return ''
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString()
}

/** Human count for IG-style stat tiles: 12500 → "12.5K". */
function statTile(label: string, value?: number | null) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-center">
      <p className="text-lg font-semibold text-slate-900">{count(value)}</p>
      <p className="text-[11px] uppercase tracking-wide text-slate-500">{label}</p>
    </div>
  )
}

type AccountMedia = MetaInstagramMedia

/**
 * Instagram workspace surface: profile cards for every Instagram Professional
 * Account channel of the company (followers, media count, biography) plus a
 * live media grid pulled straight from Graph. Sync history imports IG media and
 * its comments into the CRM so they also appear in the Feed tab.
 */
export function InstagramTab({ company, channels, canSync = true }: { company: string; channels: MetaChannel[]; canSync?: boolean }) {
  const igChannels = useMemo(() => channels.filter((channel) => channel.type === 'Instagram Professional Account'), [channels])
  const [accounts, setAccounts] = useState<MetaInstagramAccount[]>([])
  const [selectedChannel, setSelectedChannel] = useState('')
  const [media, setMedia] = useState<AccountMedia[]>([])
  const [mediaError, setMediaError] = useState<string | null>(null)
  const [mediaLoading, setMediaLoading] = useState(false)
  const [accountsLoading, setAccountsLoading] = useState(true)
  const [accountsError, setAccountsError] = useState<string | null>(null)
  const [syncing, setSyncing] = useState(false)
  const [syncNote, setSyncNote] = useState<string | null>(null)
  const [reload, setReload] = useState(0)

  useEffect(() => {
    let alive = true
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setAccountsLoading(true)
    setAccountsError(null)
    metaApi
      .instagramAccounts(company ? { company } : undefined)
      .then((result) => {
        if (!alive) return
        setAccounts(result?.accounts ?? [])
      })
      .catch((cause: unknown) => {
        if (!alive) return
        setAccounts([])
        setAccountsError(cause instanceof Error ? cause.message : 'Request failed')
      })
      .finally(() => { if (alive) setAccountsLoading(false) })
    return () => { alive = false }
  }, [company, reload])

  // Default the selection to the first account whenever the list changes.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSelectedChannel((current) => (accounts.some((account) => account.channel === current) ? current : accounts[0]?.channel ?? ''))
  }, [accounts])

  const selected = useMemo(() => accounts.find((account) => account.channel === selectedChannel) ?? null, [accounts, selectedChannel])
  const selectedChannelId = selected?.channel ?? ''

  const loadMedia = useCallback(async () => {
    if (!selectedChannelId) { setMedia([]); return }
    setMediaLoading(true)
    setMediaError(null)
    try {
      const result = await metaApi.instagramMedia({ channel: selectedChannelId, object_type: 'media', limit: 30 })
      setMedia(result?.data ?? [])
    } catch (cause: unknown) {
      setMedia([])
      setMediaError(cause instanceof Error ? cause.message : 'Could not load Instagram media')
    } finally {
      setMediaLoading(false)
    }
  }, [selectedChannelId])

  useEffect(() => {
    const timer = setTimeout(() => { void loadMedia() }, 0)
    return () => clearTimeout(timer)
  }, [loadMedia, reload])

  const syncMedia = useCallback(async () => {
    if (!selectedChannelId) return
    setSyncing(true)
    setSyncNote(null)
    try {
      const result = await metaApi.syncHistory({ channel: selectedChannelId, kind: 'posts', limit: 50 })
      setSyncNote(`Instagram history sync complete — ${result?.imported ?? 0} item${(result?.imported ?? 0) === 1 ? '' : 's'} imported.`)
      setReload((current) => current + 1)
    } catch (cause: unknown) {
      setSyncNote(cause instanceof Error ? cause.message : 'Sync failed')
    } finally {
      setSyncing(false)
    }
  }, [selectedChannelId])

  if (!igChannels.length) {
    return (
      <div className="rounded-lg border border-dashed border-slate-300 px-4 py-10 text-center text-sm text-slate-500">
        <InstagramGlyph className="mx-auto mb-2 size-6 text-slate-400" />
        No Instagram Professional Account connected for this company yet. Discover or register one in the Setup tab.
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {accounts.length > 1 ? (
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Instagram accounts">
          {accounts.map((account) => (
            <button
              key={account.channel}
              type="button"
              role="tab"
              aria-selected={account.channel === selectedChannel}
              onClick={() => setSelectedChannel(account.channel)}
              className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-medium transition ${account.channel === selectedChannel ? 'border-fuchsia-500 bg-fuchsia-500 text-white' : 'border-slate-200 bg-white text-slate-600 hover:border-fuchsia-300'}`}
            >
              <InstagramGlyph className="size-4" />
              {account.username ? `@${account.username}` : account.name || account.channel}
            </button>
          ))}
        </div>
      ) : null}

      {accountsError ? <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-700">{accountsError}</div> : null}
      {syncNote ? <p className="text-xs text-slate-500">{syncNote}</p> : null}

      {accountsLoading ? (
        <div className="rounded-lg border border-dashed border-slate-300 px-4 py-10 text-center text-sm text-slate-500">
          <RefreshCw className="mx-auto mb-2 size-5 animate-spin text-slate-400" />
          Loading Instagram accounts…
        </div>
      ) : null}

      {!accountsLoading && !accounts.length && !accountsError ? (
        <div className="rounded-lg border border-dashed border-slate-300 px-4 py-10 text-center text-sm text-slate-500">
          <InstagramGlyph className="mx-auto mb-2 size-6 text-slate-400" />
          No Instagram account data yet. Connect one in the Setup tab, then reload.
        </div>
      ) : null}

      {selected ? (
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-center gap-4 border-b border-slate-100 px-4 py-4">
            {selected.profile_picture_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={selected.profile_picture_url} alt="" className="size-16 shrink-0 rounded-full border border-slate-200 object-cover" />
            ) : (
              <span className="flex size-16 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-fuchsia-500 via-rose-500 to-amber-400 text-white">
                <InstagramGlyph className="size-8" />
              </span>
            )}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="truncate text-base font-semibold text-slate-900">{selected.username ? `@${selected.username}` : selected.name || selected.channel}</p>
                <Badge variant="outline">{selected.status || 'Connected'}</Badge>
                {selected.error ? <Badge variant="outline" className="border-rose-200 bg-rose-50 text-rose-700"><AlertTriangle className="size-3" /> token issue</Badge> : null}
              </div>
              {selected.biography ? <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">{selected.biography}</p> : null}
              {selected.website ? (
                <a href={selected.website.startsWith('http') ? selected.website : `https://${selected.website}`} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-fuchsia-600 hover:underline">
                  <ExternalLink className="size-3" /> {selected.website}
                </a>
              ) : null}
            </div>
            {canSync ? (
              <Button size="sm" variant="outline" onClick={() => void syncMedia()} disabled={syncing}>
                <CloudDownload className={syncing ? 'size-4 animate-pulse' : 'size-4'} />
                {syncing ? 'Syncing…' : 'Sync history'}
              </Button>
            ) : null}
          </div>
          <div className="grid grid-cols-3 gap-2 px-4 py-3">
            {statTile('Followers', selected.followers_count)}
            {statTile('Following', selected.follows_count)}
            {statTile('Posts', selected.media_count)}
          </div>
        </section>
      ) : null}

      {selected ? (
        <section className="space-y-2">
          <div className="flex items-center gap-2">
            <p className="text-xs text-slate-500">{media.length ? `${media.length} recent post${media.length === 1 ? '' : 's'}` : 'No media loaded'}</p>
            <Button size="sm" variant="ghost" className="ml-auto" onClick={() => void loadMedia()} disabled={mediaLoading}>
              <RefreshCw className={mediaLoading ? 'size-4 animate-spin' : 'size-4'} /> Refresh
            </Button>
          </div>
          {mediaError ? <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-700">{mediaError}</div> : null}
          {media.length ? (
            <div className="grid grid-cols-3 gap-1 sm:gap-2">
              {media.map((item) => (
                <a key={item.id} href={item.permalink || undefined} target="_blank" rel="noreferrer" className="group relative aspect-square overflow-hidden rounded-lg border border-slate-200 bg-slate-100" title={item.caption || item.id}>
                  {item.media_type === 'VIDEO' || item.media_type === 'REEL' ? (
                    <video src={item.media_url} className="size-full object-cover" muted playsInline preload="metadata" />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={item.media_url} alt={item.caption || 'Instagram media'} loading="lazy" className="size-full object-cover transition group-hover:scale-105" />
                  )}
                  {item.media_type === 'CAROUSEL_ALBUM' || item.media_type === 'VIDEO' || item.media_type === 'REEL' ? (
                    <span className="absolute right-1.5 top-1.5 rounded bg-black/50 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                      {item.media_type === 'CAROUSEL_ALBUM' ? '⧉' : '▶'}
                    </span>
                  ) : null}
                  {item.timestamp ? (
                    <span className="absolute inset-x-0 bottom-0 hidden bg-gradient-to-t from-black/60 to-transparent px-2 pb-1.5 pt-6 text-[10px] text-white group-hover:block">
                      {when(item.timestamp)}
                    </span>
                  ) : null}
                </a>
              ))}
            </div>
          ) : !mediaLoading && !mediaError ? (
            <div className="rounded-lg border border-dashed border-slate-300 px-4 py-10 text-center text-sm text-slate-500">
              <ImageIcon className="mx-auto mb-2 size-6 text-slate-400" />
              No Instagram media yet for this account.
            </div>
          ) : null}
        </section>
      ) : null}
    </div>
  )
}