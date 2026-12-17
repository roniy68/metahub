import { requireRole } from '@/lib/auth/session'

export default async function MetaLayout({ children }: { children: React.ReactNode }) {
  await requireRole(['Meta Manager', 'Meta Agent'])
  return <>{children}</>
}
