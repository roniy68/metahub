import { HeaderSkeleton, InboxSkeleton, TabsSkeleton } from '@/components/meta/page-skeletons'

export default function Loading() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading Meta workspace">
      <HeaderSkeleton titleWidth="w-72" subtitleWidth="w-96" />
      <TabsSkeleton tabs={6} />
      <InboxSkeleton />
    </div>
  )
}