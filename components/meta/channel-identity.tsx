'use client'

import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

/**
 * Channel identity: recognizable Meta brand treatment for every channel type so
 * Messenger, WhatsApp, Instagram, Facebook, and Lead Ads are identifiable at a
 * glance across the inbox, workspace, and login surfaces.
 */

export type ChannelKind = 'messenger' | 'whatsapp' | 'instagram' | 'facebook' | 'leadads' | 'other'

const KIND_BY_LABEL: Array<{ match: RegExp; kind: ChannelKind }> = [
  { match: /whatsapp|waba/i, kind: 'whatsapp' },
  { match: /messenger|facebook page|messenger page/i, kind: 'messenger' },
  { match: /instagram|ig /i, kind: 'instagram' },
  { match: /facebook(?! ?page)/i, kind: 'facebook' },
  { match: /lead ?ads|lead gen|leadgen/i, kind: 'leadads' },
]

export function channelKindOf(label: string | null | undefined): ChannelKind {
  if (!label) return 'other'
  for (const entry of KIND_BY_LABEL) {
    if (entry.match.test(label)) return entry.kind
  }
  return 'other'
}

const KIND_LABEL: Record<ChannelKind, string> = {
  messenger: 'Messenger',
  whatsapp: 'WhatsApp',
  instagram: 'Instagram',
  facebook: 'Facebook',
  leadads: 'Lead Ads',
  other: 'Channel',
}

/** Inline brand glyph: a small rounded tile with the channel's brand gradient. */
export function ChannelGlyph({ kind, className }: { kind: ChannelKind; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        'inline-flex size-6 shrink-0 items-center justify-center rounded-full text-[10px] font-extrabold',
        kind === 'whatsapp' && 'channel-whatsapp',
        kind === 'messenger' && 'channel-messenger',
        kind === 'instagram' && 'channel-instagram',
        kind === 'facebook' && 'channel-facebook',
        kind === 'leadads' && 'channel-leadads',
        kind === 'other' && 'bg-slate-200 text-slate-600',
        className,
      )}
    >
      {kind === 'whatsapp' ? 'WA' : kind === 'messenger' ? 'M' : kind === 'instagram' ? 'IG' : kind === 'facebook' ? 'f' : kind === 'leadads' ? 'LA' : '·'}
    </span>
  )
}

/** Brand badge for a channel label taken from backend data. */
export function ChannelBadge({ label, className }: { label: string | null | undefined; className?: string }) {
  const kind = channelKindOf(label)
  return (
    <Badge
      variant="outline"
      className={cn('gap-1.5 border-transparent font-semibold', className)}
      data-channel={kind}
    >
      <ChannelGlyph kind={kind} className="size-4 text-[8px]" />
      <span
        className={cn(
          kind === 'whatsapp' && 'text-emerald-700',
          kind === 'messenger' && 'text-sky-700',
          kind === 'instagram' && 'text-fuchsia-700',
          kind === 'facebook' && 'text-blue-700',
          kind === 'leadads' && 'text-indigo-700',
        )}
      >
        {label || KIND_LABEL[kind]}
      </span>
    </Badge>
  )
}

/** The full identity row used on the login page and setup surfaces. */
export function ChannelIdentityRow({ className }: { className?: string }) {
  const kinds: ChannelKind[] = ['messenger', 'whatsapp', 'instagram', 'facebook', 'leadads']
  return (
    <div className={cn('flex flex-wrap items-center gap-2', className)}>
      {kinds.map((kind) => (
        <span key={kind} className="flex items-center gap-1.5 rounded-full bg-slate-100/80 px-2.5 py-1 text-xs font-semibold text-slate-700 ring-1 ring-slate-200">
          <ChannelGlyph kind={kind} />
          {KIND_LABEL[kind]}
        </span>
      ))}
    </div>
  )
}