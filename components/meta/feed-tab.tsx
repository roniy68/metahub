'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Check, ChevronDown, ChevronUp, CloudDownload, Frame, Heart, MessageSquare, MessagesSquare, Newspaper, RefreshCw, Rss, Search, Send, Share2, ThumbsUp, Trash2, UserPlus, EyeOff, Users } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { metaApi } from '@/lib/meta/client'
import { InstagramGlyph } from '@/components/meta/channel-glyphs'
import type { MetaChannel, MetaInteraction, MetaPageFollowers } from '@/lib/types'

function channelLabel(channels: MetaChannel[], id?: string) {
  const channel = channels.find((item) => item.id === id)
  return channel?.name || id || '—'
}

function when(value?: string) {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString()
}

/** Meta-style relative time: "5m", "3h", "2d", "1w", "3mo", "1y". */
function timeAgo(value?: string) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  const diff = Date.now() - date.getTime()
  if (diff < 0) return when(value)
  const mins = Math.round(diff / 60_000)
  if (mins < 1) return 'Just now'
  if (mins < 60) return `${mins}m`
  const hours = Math.round(mins / 60)
  if (hours < 24) return `${hours}h`
  const days = Math.round(hours / 24)
  if (days < 7) return `${days}d`
  if (days < 30) return `${Math.max(1, Math.round(days / 7))}w`
  if (days < 365) return `${Math.max(1, Math.round(days / 30))}mo`
  return `${Math.max(1, Math.round(days / 365))}y`
}

/** Deterministic avatar tint so anonymous commenters still get a stable identity colour. */
const AVATAR_TINTS = [
  'bg-indigo-100 text-indigo-700',
  'bg-emerald-100 text-emerald-700',
  'bg-amber-100 text-amber-700',
  'bg-rose-100 text-rose-700',
  'bg-sky-100 text-sky-700',
  'bg-violet-100 text-violet-700',
]

function tintFor(seed: string) {
  let hash = 0
  for (let i = 0; i < seed.length; i += 1) hash = (hash * 31 + seed.charCodeAt(i)) | 0
  return AVATAR_TINTS[Math.abs(hash) % AVATAR_TINTS.length]
}

function initials(name?: string) {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

/** Both halves of a post external id: `{page_id}_{post_object_id}`. Webhook payloads may
 * reference a post by its bare object id, so comments match against either form. */
function postIdForms(externalId?: string): string[] {
  if (!externalId) return []
  const forms = [externalId]
  const idx = externalId.indexOf('_')
  if (idx > 0) forms.push(externalId.slice(idx + 1))
  return forms
}

/** Graph media attachment pulled from a post payload (nested feed edge shape). */
type PostMedia = { media?: { image?: { src?: string }; src?: string }; url?: string; description?: string; caption?: string; type?: string }

/** The Graph payload for a stored interaction: `{field, item, value}` where `value`
 * is the raw feed node (message, full_picture, attachments, shares, comments summary…). */
type GraphPayload = { field?: string; item?: string; value?: Record<string, unknown> }

function parsePayload(raw?: string): GraphPayload | null {
  if (!raw) return null
  try {
    return JSON.parse(raw) as GraphPayload
  } catch {
    return null
  }
}

function mediaSrc(attachment: PostMedia): string | null {
  const image = attachment.media?.image?.src ?? attachment.media?.src
  return image || attachment.url || null
}

/** Human count for FB-style engagement labels: 1200 → "1.2K". */
function count(value?: number | null) {
  if (value === undefined || value === null) return null
  if (value < 1000) return String(value)
  if (value < 1_000_000) return `${(value / 1000).toFixed(value < 10_000 ? 1 : 0).replace(/\.0$/, '')}K`
  return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`
}

type Variant = 'feed' | 'subs'

/**
 * Facebook-style workspace surface for one company.
 *
 * - `feed`: top-level post cards with comments nested underneath, like the Facebook feed.
 * - `subs`: flat list of subscription events (page follows, app subscriptions, mentions…).
 */
type FeedActionState = { busy: string; error: string | null }

export function FeedTab({ company, channels, variant = 'feed', canSync = true }: { company: string; channels: MetaChannel[]; variant?: Variant; canSync?: boolean }) {
  const [posts, setPosts] = useState<MetaInteraction[]>([])
  const [comments, setComments] = useState<MetaInteraction[]>([])
  const [rows, setRows] = useState<MetaInteraction[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [reload, setReload] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [openPosts, setOpenPosts] = useState<Record<string, boolean>>({})
  const [embeds, setEmbeds] = useState<Record<string, boolean>>({})
  const [action, setAction] = useState<FeedActionState>({ busy: '', error: null })
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [syncing, setSyncing] = useState(false)
  const [syncNote, setSyncNote] = useState<string | null>(null)
  const [followers, setFollowers] = useState<MetaPageFollowers | null>(null)

  const pageChannels = useMemo(() => channels.filter((channel) => channel.type === 'Facebook Page'), [channels])

  /** Pull post history from every Facebook Page channel of this company, then reload. */
  const syncPosts = useCallback(async () => {
    if (!pageChannels.length) { setSyncNote('No Facebook Page channels connected for this company yet.'); return }
    setSyncing(true); setSyncNote(null)
    let imported = 0
    let failed = 0
    for (const channel of pageChannels) {
      try {
        const result = await metaApi.syncHistory({ channel: channel.id, kind: 'posts', limit: 50 })
        imported += Number(result?.imported ?? 0)
      } catch {
        failed += 1
      }
    }
    setSyncing(false)
    setSyncNote(`History sync complete — ${imported} item${imported === 1 ? '' : 's'} imported${failed ? ` · ${failed} channel${failed === 1 ? '' : 's'} failed` : ''}.`)
    setPage(1); setPosts([]); setReload((current) => current + 1)
  }, [pageChannels])

  // Subs variant: aggregate follower counts (Meta exposes fan_count only — individual
  // followers arrive as feed_follow webhook events, which render as rows below).
  useEffect(() => {
    if (variant !== 'subs') return
    let alive = true
    metaApi.pageFollowers(company ? { company } : undefined).then((result) => { if (alive) setFollowers(result) }).catch(() => { if (alive) setFollowers(null) })
    return () => { alive = false }
  }, [variant, company, reload])

  useEffect(() => {
    const timer = setTimeout(() => { setSearch(searchInput.trim()); setPage(1) }, 400)
    return () => clearTimeout(timer)
  }, [searchInput])

  const loadPage = useCallback(async (nextPage: number) => {
    setLoading(true)
    setError(null)
    try {
      const result = await metaApi.interactions({
        company: company || undefined,
        event_type: variant === 'feed' ? 'Post' : 'Subscription',
        search: search || undefined,
        page: nextPage,
        page_size: variant === 'feed' ? 20 : 50,
      })
      const data = result?.data ?? []
      if (variant === 'feed') {
        setPosts((current) => (nextPage === 1 ? data : [...current, ...data]))
      } else {
        setRows((current) => (nextPage === 1 ? data : [...current, ...data]))
      }
      setTotal(Number(result?.total ?? data.length))
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : 'Request failed')
    } finally {
      setLoading(false)
    }
  }, [company, variant, search])

  useEffect(() => {
    // `reload` in deps is the refresh trigger: bumping it re-runs the loader.
    const timer = setTimeout(() => { void loadPage(page) }, 0)
    return () => clearTimeout(timer)
  }, [loadPage, page, reload])

  // Feed variant: pull comments for every post currently on screen in one request.
  const postIds = useMemo(() => Array.from(new Set(posts.flatMap((post) => postIdForms(post.external_event_id)))), [posts])
  const commentRequest = useRef(0)
  const loadComments = useCallback(async () => {
    const requestId = ++commentRequest.current
    if (!postIds.length) { setComments([]); return }
    try {
      const result = await metaApi.interactions({
        company: company || undefined,
        event_type: 'Comment',
        parent_event_ids: postIds.join(','),
        page: 1,
        page_size: 100,
      })
      if (requestId === commentRequest.current) setComments(result?.data ?? [])
    } catch {
      if (requestId === commentRequest.current) setComments([])
    }
  }, [company, postIds])
  useEffect(() => {
    if (variant !== 'feed') return
    const timer = setTimeout(() => { void loadComments() }, 0)
    return () => clearTimeout(timer)
  }, [variant, loadComments])

  // Group fetched comments under their post, matching either id form.
  const commentsByPost = useMemo(() => {
    const parentToPost = new Map<string, string>()
    for (const post of posts) {
      for (const form of postIdForms(post.external_event_id)) parentToPost.set(form, post.name)
    }
    const map = new Map<string, MetaInteraction[]>()
    for (const comment of comments) {
      const postName = comment.parent_event_id ? parentToPost.get(comment.parent_event_id) : undefined
      if (!postName) continue
      const list = map.get(postName) ?? []
      list.push(comment)
      map.set(postName, list)
    }
    for (const list of map.values()) list.sort((a, b) => (a.received_at || '').localeCompare(b.received_at || ''))
    return map
  }, [comments, posts])

  const shown = variant === 'feed' ? posts.length : rows.length
  const toggleComments = useCallback((name: string) => {
    setOpenPosts((current) => ({ ...current, [name]: !current[name] }))
  }, [])

  /** Run a Graph feed action for a page channel and refresh the feed on success. */
  const runFeedAction = useCallback(async (post: MetaInteraction, actionName: 'comment' | 'like' | 'hide' | 'delete', objectId?: string, message?: string) => {
    const target = objectId || post.external_event_id
    if (!target || !post.channel) return
    const key = `${post.name}:${objectId ?? 'post'}:${actionName}`
    setAction({ busy: key, error: null })
    try {
      await metaApi.feedAction({ channel: post.channel, object_id: target, action: actionName, message, confirm: actionName === 'hide' || actionName === 'delete' })
      if (actionName === 'comment') setDrafts((current) => ({ ...current, [post.name]: '' }))
      if (actionName === 'delete' && objectId) setComments((current) => current.filter((item) => item.name !== objectId))
      setPage(1)
      setPosts([])
      setReload((current) => current + 1)
    } catch (cause: unknown) {
      setAction({ busy: '', error: cause instanceof Error ? cause.message : 'Action failed' })
      return
    }
    setAction({ busy: '', error: null })
  }, [])

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-xs text-slate-500">
          {variant === 'feed'
            ? `${shown}${total > shown ? ` of ${total}` : ''} post${shown === 1 ? '' : 's'} · comments nested under each post`
            : `${shown}${total > shown ? ` of ${total}` : ''} subscription event${shown === 1 ? '' : 's'}`}
        </p>
        <div className="relative ml-auto w-full sm:w-64">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <Input
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder={variant === 'feed' ? 'Search posts' : 'Search subscriptions'}
            className="pl-8"
          />
        </div>
        <Button size="sm" variant="outline" onClick={() => { setPage(1); setPosts([]); setRows([]); setReload((current) => current + 1) }} disabled={loading}>
          <RefreshCw className={loading ? 'size-4 animate-spin' : 'size-4'} />
          Refresh
        </Button>
        {variant === 'feed' && canSync ? (
          <Button size="sm" variant="outline" onClick={() => void syncPosts()} disabled={syncing || loading}>
            <CloudDownload className={syncing ? 'size-4 animate-pulse' : 'size-4'} />
            {syncing ? 'Syncing…' : 'Sync history'}
          </Button>
        ) : null}
        {variant === 'subs' && followers?.pages?.length ? (
          <span className="flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600" title={followers.pages.map((page) => `${page.name || page.channel || 'Page'}: ${page.followers ?? '—'}`).join('\n')}>
            <Users className="size-3.5 text-indigo-500" />
            {count(followers.total)} follower{followers.total === 1 ? '' : 's'} · {followers.pages.length} page{followers.pages.length === 1 ? '' : 's'}
          </span>
        ) : null}
      </div>
      {syncNote ? <p className="text-xs text-slate-500">{syncNote}</p> : null}

      {error || action.error ? <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-700">{action.error || error}</div> : null}

      {!loading && !shown ? (
        <div className="rounded-lg border border-dashed border-slate-300 px-4 py-10 text-center text-sm text-slate-500">
          {variant === 'feed' ? (
            <>
              <Newspaper className="mx-auto mb-2 size-6 text-slate-400" />
              No posts yet for this company. Run “Sync history” on a Facebook Page channel in Setup to import posts and their comments.
            </>
          ) : (
            <>
              <Rss className="mx-auto mb-2 size-6 text-slate-400" />
              No subscription events yet. Page follows, app subscriptions and mentions arrive here as webhooks fire.
            </>
          )}
        </div>
      ) : null}

      {variant === 'feed' ? (
        <div className="space-y-3">
          {posts.map((post) => {
            const postComments = commentsByPost.get(post.name) ?? []
            const open = Boolean(openPosts[post.name])
            const payload = parsePayload(post.payload_json)
            const value = payload?.value ?? {}
            const attachmentsValue = value.attachments as { data?: PostMedia[] } | undefined
            const attachments = Array.isArray(attachmentsValue?.data) ? attachmentsValue.data : []
            const likesValue = value.likes as { summary?: { total_count?: number } } | undefined
            const likes = Number(likesValue?.summary?.total_count ?? 0)
            const sharesValue = value.shares as { count?: number } | undefined
            const shares = Number(sharesValue?.count ?? 0)
            const permalink = typeof value.permalink_url === 'string' ? value.permalink_url : ''
            const busy = action.busy
            const draft = drafts[post.name] ?? ''
            const embedded = Boolean(embeds[post.name]) && Boolean(permalink)
            return (
              <article key={post.name} className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                <div className="flex items-center gap-3 px-4 pt-3">
                  <span className={`flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${tintFor(post.external_event_id || post.name)}`}>
                    {initials(post.sender_name)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-slate-900">{post.sender_name || 'Page post'}</p>
                    <p className="flex items-center gap-1 text-xs text-slate-500">
                      <span className="truncate">{channelLabel(channels, post.channel)}</span>
                      <span aria-hidden>·</span>
                      <time title={when(post.received_at)}>{timeAgo(post.received_at) || '—'}</time>
                      {typeof value.status_type === 'string' && value.status_type ? (
                        <>
                          <span aria-hidden>·</span>
                          <span className="capitalize">{String(value.status_type).replace(/_/g, ' ')}</span>
                        </>
                      ) : null}
                    </p>
                  </div>
                  {permalink ? (
                    <a href={permalink} target="_blank" rel="noreferrer" className="shrink-0 text-xs font-medium text-indigo-600 hover:underline">
                      View on Facebook
                    </a>
                  ) : post.external_event_id ? <span className="hidden max-w-40 truncate text-[11px] text-slate-300 sm:block" title={post.external_event_id}>{post.external_event_id}</span> : null}
                </div>
                {post.message_text ? (
                  <p className="whitespace-pre-wrap break-words px-4 py-3 text-[15px] leading-relaxed text-slate-800">{post.message_text}</p>
                ) : null}
                {attachments.length ? (
                  <div className={`grid gap-0.5 ${attachments.length > 1 ? 'grid-cols-2' : 'grid-cols-1'}`}>
                    {attachments.map((attachment, index) => {
                      const src = mediaSrc(attachment)
                      if (!src) return null
                      return (
                        <a key={index} href={attachment.url || permalink || undefined} target="_blank" rel="noreferrer" className="block">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={src} alt={attachment.description || attachment.caption || 'Post media'} loading="lazy" className="max-h-[520px] w-full bg-slate-100 object-cover" />
                        </a>
                      )
                    })}
                  </div>
                ) : value.full_picture ? (
                  <a href={permalink || undefined} target="_blank" rel="noreferrer" className="block">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={String(value.full_picture)} alt="Post picture" loading="lazy" className="max-h-[520px] w-full bg-slate-100 object-cover" />
                  </a>
                ) : null}
                {embedded && permalink ? (
                  <div className="border-t border-slate-100 bg-slate-50 px-4 py-3">
                    <iframe
                      title="Facebook post embed"
                      src={`https://www.facebook.com/plugins/post.php?href=${encodeURIComponent(permalink)}&show_text=true&width=500`}
                      className="h-[640px] w-full max-w-[500px] rounded-lg border-0 bg-white"
                      loading="lazy"
                      scrolling="no"
                      allow="encrypted-media; clipboard-write; web-share"
                    />
                  </div>
                ) : null}
                {(likes || shares || postComments.length) ? (
                  <div className="flex items-center gap-3 px-4 py-1.5 text-xs text-slate-500">
                    {likes ? (
                      <span className="flex items-center gap-1" title={`${likes} reaction${likes === 1 ? '' : 's'}`}>
                        <span className="flex size-4 items-center justify-center rounded-full bg-indigo-500 text-white"><Heart className="size-2.5 fill-current" /></span>
                        <span className="flex size-4 items-center justify-center rounded-full bg-sky-500 text-white"><ThumbsUp className="size-2.5 fill-current" /></span>
                        {count(likes)}
                      </span>
                    ) : null}
                    {shares ? (
                      <span className="flex items-center gap-1" title={`${shares} share${shares === 1 ? '' : 's'}`}>
                        <Share2 className="size-3" /> {count(shares)}
                      </span>
                    ) : null}
                    {postComments.length ? (
                      <button type="button" className="ml-auto flex items-center gap-1 hover:underline" onClick={() => toggleComments(post.name)}>
                        <MessagesSquare className="size-3" /> {postComments.length} comment{postComments.length === 1 ? '' : 's'}
                        {open ? <ChevronUp className="size-3" /> : <ChevronDown className="size-3" />}
                      </button>
                    ) : null}
                  </div>
                ) : null}
                <div className="border-t border-slate-100 px-2 py-0.5 sm:px-3">
                  <div className="flex items-center">
                    <button
                      type="button"
                      className={`flex flex-1 items-center justify-center gap-2 rounded-md px-3 py-2 text-xs font-semibold transition hover:bg-slate-100 ${busy === `${post.name}:post:like` ? 'opacity-50' : ''} ${busy ? 'pointer-events-none' : ''}`}
                      onClick={() => void runFeedAction(post, 'like')}
                      title="Like this post as the page"
                    >
                      <ThumbsUp className="size-4" /> Like
                    </button>
                    <button
                      type="button"
                      className={`flex flex-1 items-center justify-center gap-2 rounded-md px-3 py-2 text-xs font-semibold transition hover:bg-slate-100 ${open ? 'text-indigo-600' : ''} ${busy ? 'pointer-events-none opacity-50' : ''}`}
                      onClick={() => toggleComments(post.name)}
                    >
                      <MessageSquare className="size-4" /> Comment
                    </button>
                    {post.external_event_id ? (
                      <button
                        type="button"
                        className={`flex flex-1 items-center justify-center gap-2 rounded-md px-3 py-2 text-xs font-semibold transition hover:bg-slate-100 ${busy ? 'pointer-events-none opacity-50' : ''}`}
                        onClick={async () => {
                          const url = permalink || post.external_event_id || ''
                          try {
                            await navigator.clipboard?.writeText(url)
                          } catch {
                            // Clipboard unavailable (e.g. insecure origin) — nothing to do.
                          }
                        }}
                        title="Copy post link"
                      >
                        <Share2 className="size-4" /> Share
                      </button>
                    ) : null}
                    {permalink ? (
                      <button
                        type="button"
                        className={`flex flex-1 items-center justify-center gap-2 rounded-md px-3 py-2 text-xs font-semibold transition hover:bg-slate-100 ${embedded ? 'text-indigo-600' : ''}`}
                        onClick={() => setEmbeds((current) => ({ ...current, [post.name]: !current[post.name] }))}
                        title={embedded ? 'Hide the Facebook embed' : 'Render the original Facebook post'}
                      >
                        <Frame className="size-4" /> Embed
                      </button>
                    ) : null}
                  </div>
                </div>
                {open ? (
                  <div className="space-y-2 border-t border-slate-100 px-4 py-2">
                    {postComments.length ? (
                      <ul className="space-y-2">
                        {postComments.map((comment) => {
                          const commentBusy = busy === `${post.name}:${comment.name}:hide` || busy === `${post.name}:${comment.name}:delete`
                          return (
                            <li key={comment.name} className="flex items-start gap-2">
                              <span className={`flex size-7 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${tintFor(comment.external_event_id || comment.name)}`}>
                                {initials(comment.sender_name)}
                              </span>
                              <div className="min-w-0 flex-1">
                                <div className="inline-block max-w-full rounded-2xl bg-slate-100 px-3 py-1.5">
                                  <p className="text-xs font-semibold text-slate-800">{comment.sender_name || comment.sender_contact || 'Facebook user'}</p>
                                  {comment.message_text ? <p className="whitespace-pre-wrap break-words text-sm text-slate-700">{comment.message_text}</p> : null}
                                </div>
                                <div className="mt-0.5 flex items-center gap-3 pl-1 text-[11px] text-slate-400">
                                  <time title={when(comment.received_at)}>{timeAgo(comment.received_at) || '—'}</time>
                                  {comment.external_event_id ? (
                                    <button type="button" className={`hover:underline hover:text-slate-600 ${commentBusy || busy ? 'pointer-events-none opacity-50' : ''}`} onClick={() => void runFeedAction(post, 'hide', comment.external_event_id)} title="Hide this comment">
                                      <span className="flex items-center gap-1"><EyeOff className="size-3" /> Hide</span>
                                    </button>
                                  ) : null}
                                  {comment.external_event_id ? (
                                    <button type="button" className={`hover:text-rose-500 ${commentBusy || busy ? 'pointer-events-none opacity-50' : ''}`} onClick={() => void runFeedAction(post, 'delete', comment.external_event_id)} title="Delete this comment">
                                      <span className="flex items-center gap-1"><Trash2 className="size-3" /> Delete</span>
                                    </button>
                                  ) : null}
                                  {!comment.crm_lead ? (
                                    <button type="button" className="hover:text-emerald-600" onClick={async () => {
                                      setAction({ busy: `${post.name}:${comment.name}:lead`, error: null })
                                      try {
                                        await metaApi.createLead({ interaction_id: comment.name })
                                      } catch (cause: unknown) {
                                        setAction({ busy: '', error: cause instanceof Error ? cause.message : 'Could not create lead' })
                                        return
                                      }
                                      setAction({ busy: '', error: null })
                                    }} title="Create a CRM lead from this commenter">
                                      <span className="flex items-center gap-1"><UserPlus className="size-3" /> Lead</span>
                                    </button>
                                  ) : (
                                    <span className="flex items-center gap-1 text-emerald-600" title={`CRM Lead ${comment.crm_lead}`}><Check className="size-3" /> Lead</span>
                                  )}
                                </div>
                              </div>
                            </li>
                          )
                        })}
                      </ul>
                    ) : (
                      <p className="py-1 text-xs text-slate-400">No comments imported</p>
                    )}
                    <div className="flex items-center gap-2 border-t border-slate-100 pt-2">
                      <span className={`flex size-7 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${tintFor(post.external_event_id || post.name)}`}>
                        {initials(post.sender_name)}
                      </span>
                      <Input
                        value={draft}
                        onChange={(event) => setDrafts((current) => ({ ...current, [post.name]: event.target.value }))}
                        onKeyDown={(event) => { if (event.key === 'Enter' && draft.trim()) void runFeedAction(post, 'comment', undefined, draft.trim()) }}
                        placeholder="Write a comment as the page…"
                        className="h-8 flex-1 rounded-full bg-slate-100 text-sm"
                        disabled={Boolean(busy)}
                      />
                      <Button size="icon" variant="ghost" className="size-8 shrink-0 rounded-full" disabled={!draft.trim() || Boolean(busy)} onClick={() => void runFeedAction(post, 'comment', undefined, draft.trim())} title="Post comment">
                        {busy === `${post.name}:post:comment` ? <RefreshCw className="size-4 animate-spin" /> : <Send className="size-4" />}
                      </Button>
                    </div>
                  </div>
                ) : null}
              </article>
            )
          })}
        </div>
      ) : (
        <div className="space-y-4">
          {followers?.pages?.length ? (
            <section className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Audience</p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                <div className="rounded-xl border border-indigo-100 bg-indigo-50/60 px-3 py-3 text-center">
                  <p className="text-xl font-semibold text-slate-900">{count(followers.total ?? 0)}</p>
                  <p className="text-[11px] uppercase tracking-wide text-slate-500">Total followers</p>
                </div>
                {followers.pages.map((page) => (
                  <div key={page.channel || page.name || page.page_id} className="rounded-xl border border-slate-200 bg-white px-3 py-3 text-center">
                    <span className="mx-auto mb-1 flex size-8 items-center justify-center rounded-full bg-slate-100">
                      {page.channel_type === 'Instagram Professional Account' ? <InstagramGlyph className="size-4 text-fuchsia-600" /> : <Users className="size-4 text-sky-600" />}
                    </span>
                    <p className="text-lg font-semibold text-slate-900">{count(page.followers) ?? '—'}</p>
                    <p className="truncate text-[11px] text-slate-500" title={page.name || page.channel || ''}>{page.name || page.channel || page.page_id || 'Page'}</p>
                  </div>
                ))}
              </div>
            </section>
          ) : null}
          <section className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Individual follower &amp; subscription events</p>
            <ul className="space-y-2">
          {rows.map((row) => (
            <li key={row.name} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="secondary"><Rss className="size-3" />{row.event_type}</Badge>
                <span className="font-medium text-slate-900">{row.sender_name || row.sender_contact || (row.event_type === 'Subscription' ? 'Facebook user' : 'Unknown sender')}</span>
                <span className="text-xs text-slate-500">{channelLabel(channels, row.channel)}</span>
                <span className="ml-auto text-xs text-slate-400">{when(row.received_at)}</span>
              </div>
              {row.message_text ? <p className="mt-1 whitespace-pre-wrap break-words text-slate-700">{row.message_text}</p> : null}
              <div className="mt-1 flex flex-wrap gap-2 text-[11px] text-slate-400">
                {row.crm_lead ? <span>Lead: {row.crm_lead}</span> : null}
                {row.status ? <span>Status: {row.status}</span> : null}
                {row.external_event_id ? <span>ID: {row.external_event_id}</span> : null}
              </div>
            </li>
          ))}
            </ul>
          </section>
        </div>
      )}

      {shown < total ? (
        <div className="flex justify-center">
          <Button variant="outline" size="sm" onClick={() => setPage((current) => current + 1)} disabled={loading}>
            Load more ({total - shown} remaining)
          </Button>
        </div>
      ) : null}
    </div>
  )
}