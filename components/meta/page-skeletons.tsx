import { Skeleton } from '@/components/ui/skeleton'

/**
 * Facebook-style loading skeletons.
 *
 * Each block mirrors the shape of the real surface it precedes, so the page
 * appears to "fill in" as data streams instead of snapping in. Keep every
 * skeleton aria-hidden and wrap the page in aria-busy at the route level.
 */

export function HeaderSkeleton({
  titleWidth = 'w-64',
  subtitleWidth = 'w-96',
}: {
  titleWidth?: string
  subtitleWidth?: string
}) {
  return (
    <div className="space-y-2" aria-hidden>
      <Skeleton className={`h-8 ${titleWidth} rounded-lg`} />
      <Skeleton className={`h-4 ${subtitleWidth} max-w-full rounded-md`} />
    </div>
  )
}

export function StatGridSkeleton({ cards = 4, className = '' }: { cards?: number; className?: string }) {
  return (
    <div className={`grid gap-4 sm:grid-cols-2 xl:grid-cols-4 ${className}`} aria-hidden>
      {Array.from({ length: cards }).map((_, index) => (
        <div key={index} className="rounded-2xl border border-slate-200/70 bg-white/70 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <Skeleton className="h-3 w-24 rounded-md" />
            <Skeleton className="size-9 rounded-lg" />
          </div>
          <Skeleton className="mt-4 h-8 w-20 rounded-lg" />
          <Skeleton className="mt-3 h-3 w-32 rounded-md" />
        </div>
      ))}
    </div>
  )
}

export function CardSkeleton({
  titleWidth = 'w-40',
  rows = 4,
  rowClassName = 'h-4',
  className = '',
}: {
  titleWidth?: string
  rows?: number
  rowClassName?: string
  className?: string
}) {
  return (
    <div
      className={`rounded-2xl border border-slate-200/70 bg-white/70 p-5 shadow-sm ${className}`}
      aria-hidden
    >
      <div className="flex items-center gap-3">
        <Skeleton className="size-9 rounded-lg" />
        <Skeleton className={`h-4 ${titleWidth} rounded-md`} />
      </div>
      <div className="mt-5 space-y-3">
        {Array.from({ length: rows }).map((_, index) => (
          <div key={index} className="flex items-center gap-3">
            <Skeleton className="size-8 shrink-0 rounded-full" />
            <Skeleton className={`flex-1 ${rowClassName} rounded-md`} />
            <Skeleton className="h-4 w-10 rounded-md" />
          </div>
        ))}
      </div>
    </div>
  )
}

export function ListRowsSkeleton({ rows = 6, className = '' }: { rows?: number; className?: string }) {
  return (
    <div className={`space-y-2 ${className}`} aria-hidden>
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="flex items-center gap-3 rounded-xl border border-slate-100 px-3 py-2.5">
          <Skeleton className="size-9 shrink-0 rounded-full" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <Skeleton className="h-3.5 w-2/5 rounded-md" />
            <Skeleton className="h-3 w-3/5 rounded-md" />
          </div>
          <Skeleton className="h-5 w-12 shrink-0 rounded-full" />
        </div>
      ))}
    </div>
  )
}

export function TabsSkeleton({ tabs = 5 }: { tabs?: number }) {
  return (
    <div className="flex flex-wrap gap-2" aria-hidden>
      {Array.from({ length: tabs }).map((_, index) => (
        <Skeleton key={index} className="h-9 w-28 rounded-full" />
      ))}
    </div>
  )
}

export function ChatSkeleton({ messages = 6 }: { messages?: number }) {
  return (
    <div className="space-y-4" aria-hidden>
      {Array.from({ length: messages }).map((_, index) => {
        const inbound = index % 2 === 0
        return (
          <div key={index} className={`flex ${inbound ? 'justify-start' : 'justify-end'}`}>
            <Skeleton
              className={`h-12 rounded-2xl ${inbound ? 'rounded-bl-md' : 'rounded-br-md'} ${
                index % 3 === 0 ? 'w-2/3' : index % 3 === 1 ? 'w-1/2' : 'w-3/5'
              }`}
            />
          </div>
        )
      })}
      <div className="flex items-center gap-3 pt-2">
        <Skeleton className="h-10 flex-1 rounded-full" />
        <Skeleton className="size-10 rounded-full" />
      </div>
    </div>
  )
}

export function InboxSkeleton() {
  return (
    <div className="grid gap-4 lg:grid-cols-[20rem_1fr]" aria-hidden>
      <div className="rounded-2xl border border-slate-200/70 bg-white/70 p-4 shadow-sm">
        <Skeleton className="h-9 w-full rounded-xl" />
        <ListRowsSkeleton rows={7} className="mt-4" />
      </div>
      <div className="rounded-2xl border border-slate-200/70 bg-white/70 p-5 shadow-sm">
        <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
          <Skeleton className="size-10 rounded-full" />
          <div className="space-y-1.5">
            <Skeleton className="h-3.5 w-40 rounded-md" />
            <Skeleton className="h-3 w-24 rounded-md" />
          </div>
        </div>
        <div className="pt-4">
          <ChatSkeleton />
        </div>
      </div>
    </div>
  )
}

export function TableSkeleton({ rows = 8, columns = 5 }: { rows?: number; columns?: number }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white/70 shadow-sm" aria-hidden>
      <div className="flex gap-4 border-b border-slate-100 px-4 py-3">
        {Array.from({ length: columns }).map((_, index) => (
          <Skeleton key={index} className={`h-3 rounded-md ${index === 0 ? 'w-32' : 'flex-1'}`} />
        ))}
      </div>
      <div className="divide-y divide-slate-100">
        {Array.from({ length: rows }).map((_, rowIndex) => (
          <div key={rowIndex} className="flex items-center gap-4 px-4 py-3">
            {Array.from({ length: columns }).map((_, colIndex) => (
              <Skeleton
                key={colIndex}
                className={`h-3.5 rounded-md ${colIndex === 0 ? 'w-32' : 'flex-1'}`}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}