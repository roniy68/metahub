import { CardSkeleton, HeaderSkeleton, ListRowsSkeleton, StatGridSkeleton } from '@/components/meta/page-skeletons'

export default function Loading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading dashboard">
      <HeaderSkeleton titleWidth="w-80" subtitleWidth="w-96" />
      <StatGridSkeleton cards={4} />
      <div className="grid gap-5 lg:grid-cols-2">
        <CardSkeleton rows={5} />
        <CardSkeleton rows={5} />
      </div>
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200/70 bg-white/70 p-5 shadow-sm" aria-hidden>
          <ListRowsSkeleton rows={4} />
        </div>
        <div className="rounded-2xl border border-slate-200/70 bg-white/70 p-5 shadow-sm lg:col-span-2" aria-hidden>
          <ListRowsSkeleton rows={4} />
        </div>
      </div>
    </div>
  )
}