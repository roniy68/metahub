import { HeaderSkeleton, TabsSkeleton, TableSkeleton } from '@/components/meta/page-skeletons'

export default function Loading() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading">
      <HeaderSkeleton />
      <TabsSkeleton tabs={4} />
      <TableSkeleton rows={8} />
    </div>
  )
}
