'use client'

import * as React from 'react'
import Link from 'next/link'
import { ArrowUpRight, BookOpenText, ChevronDown, Search, SearchX } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { cn } from 'cn'
import { DOCS_GROUPS, type DocsFeature } from '@/lib/docs-features'

/**
 * Floating "Docs" button: opens a searchable in-app guide describing every
 * feature surface, what it does, and where to find it. Static product
 * knowledge only — no ERP data, credentials, or account detail.
 */
export function DocsFab() {
  const [open, setOpen] = React.useState(false)
  const [query, setQuery] = React.useState('')
  const [expandedId, setExpandedId] = React.useState<string | null>(null)

  const needle = query.trim().toLowerCase()
  const groups = React.useMemo(() => {
    if (!needle) return DOCS_GROUPS
    return DOCS_GROUPS.map((group) => ({
      ...group,
      features: group.features.filter((feature) => {
        const haystack = [feature.title, feature.summary, feature.roles ?? '', ...feature.details]
          .join(' ')
          .toLowerCase()
        return haystack.includes(needle) || group.label.toLowerCase().includes(needle)
      }),
    })).filter((group) => group.features.length > 0)
  }, [needle])

  const matchCount = groups.reduce((sum, group) => sum + group.features.length, 0)

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open feature docs"
        className="group fixed bottom-5 right-5 z-40 flex items-center gap-2 rounded-full border border-indigo-400/30 bg-slate-950 px-4 py-3 text-sm font-bold text-white shadow-xl shadow-slate-950/30 transition hover:-translate-y-0.5 hover:border-indigo-300/60 hover:shadow-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 sm:bottom-7 sm:right-7"
      >
        <span className="flex size-6 items-center justify-center rounded-full bg-indigo-500/20 text-indigo-300 transition group-hover:bg-indigo-500 group-hover:text-white">
          <BookOpenText className="size-3.5" />
        </span>
        Docs
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[85dvh] w-[calc(100%-1.5rem)] max-w-2xl gap-3 p-0 sm:max-w-3xl">
          <div className="flex items-start justify-between gap-3 border-b border-border px-4 pt-4 pb-3 sm:px-6 sm:pt-5">
            <div className="min-w-0">
              <DialogTitle className="flex items-center gap-2 text-base font-extrabold text-slate-950 sm:text-lg">
                <span className="flex size-7 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                  <BookOpenText className="size-4" />
                </span>
                App guide
              </DialogTitle>
              <DialogDescription className="mt-1 text-xs text-slate-500 sm:text-sm">
                Every feature in MetaHub — what it does and where to find it.
              </DialogDescription>
            </div>
          </div>

          <div className="px-4 sm:px-6">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search features… (inbox, broadcast, billing)"
                className="pl-9"
                aria-label="Search features"
              />
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4 sm:px-6 sm:pb-6">
            {matchCount === 0 ? (
              <div className="flex flex-col items-center gap-2 py-10 text-center">
                <SearchX className="size-6 text-slate-300" />
                <p className="text-sm font-semibold text-slate-700">No features match “{query}”.</p>
                <p className="text-xs text-slate-500">Try a different word — e.g. “leads”, “realtime”, “billing”.</p>
              </div>
            ) : (
              <div className="space-y-5">
                {groups.map((group) => {
                  const GroupIcon = group.icon
                  return (
                    <section key={group.id} aria-label={group.label}>
                      <header className="sticky top-0 z-10 -mx-1 flex items-center gap-2 bg-background/95 px-1 py-1.5 backdrop-blur">
                        <span className="flex size-6 items-center justify-center rounded-md bg-slate-100 text-slate-600">
                          <GroupIcon className="size-3.5" />
                        </span>
                        <h3 className="text-[11px] font-black uppercase tracking-[0.14em] text-slate-500">{group.label}</h3>
                        <span className="hidden truncate text-[11px] text-slate-400 sm:inline">· {group.blurb}</span>
                      </header>
                      <ul className="mt-1 space-y-1.5">
                        {group.features.map((feature) => (
                          <DocsFeatureRow
                            key={feature.id}
                            feature={feature}
                            expanded={expandedId === feature.id}
                            onToggle={() => setExpandedId((current) => (current === feature.id ? null : feature.id))}
                            onNavigate={() => setOpen(false)}
                          />
                        ))}
                      </ul>
                    </section>
                  )
                })}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}

function DocsFeatureRow({
  feature,
  expanded,
  onToggle,
  onNavigate,
}: {
  feature: DocsFeature
  expanded: boolean
  onToggle: () => void
  onNavigate: () => void
}) {
  const Icon = feature.icon
  return (
    <li className={cn('rounded-xl border transition', expanded ? 'border-indigo-200 bg-indigo-50/40' : 'border-slate-200 bg-white/60 hover:border-indigo-200')}>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={expanded}
        className="flex w-full items-center gap-3 px-3 py-2.5 text-left"
      >
        <span
          className={cn(
            'flex size-8 shrink-0 items-center justify-center rounded-lg transition',
            expanded ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-500',
          )}
        >
          <Icon className="size-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-1.5">
            <span className="truncate text-sm font-bold text-slate-950">{feature.title}</span>
            {feature.roles ? (
              <Badge variant="secondary" className="shrink-0 bg-slate-100 text-[10px] text-slate-500">
                {feature.roles}
              </Badge>
            ) : null}
          </span>
          <span className="mt-0.5 block truncate text-xs text-slate-500">{feature.summary}</span>
        </span>
        <ChevronDown className={cn('size-4 shrink-0 text-slate-400 transition-transform', expanded && 'rotate-180')} />
      </button>
      {expanded ? (
        <div className="border-t border-indigo-100 px-3 pt-2.5 pb-3 sm:px-4">
          <ul className="space-y-1.5">
            {feature.details.map((detail) => (
              <li key={detail} className="flex gap-2 text-xs leading-relaxed text-slate-600 sm:text-[13px]">
                <span className="mt-1.5 size-1 shrink-0 rounded-full bg-indigo-400" aria-hidden />
                <span>{detail}</span>
              </li>
            ))}
          </ul>
          {feature.href ? (
            <Link
              href={feature.href}
              onClick={onNavigate}
              className="mt-2.5 inline-flex items-center gap-1 rounded-lg bg-slate-950 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-indigo-600"
            >
              Open
              <ArrowUpRight className="size-3.5" />
            </Link>
          ) : null}
        </div>
      ) : null}
    </li>
  )
}