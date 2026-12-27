import { requireRole } from '@/lib/auth/session'
import { CompanyBootstrap } from '@/components/meta/company-bootstrap'

export default async function MetaLayout({ children }: { children: React.ReactNode }) {
  await requireRole(['Meta Manager', 'Meta Agent'])
  return <CompanyBootstrap>{children}</CompanyBootstrap>
}
