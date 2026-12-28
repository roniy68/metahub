import { requireRole } from '@/lib/auth/session'
import { CompanyBootstrap } from '@/components/meta/company-bootstrap'

export default async function MetaLayout({ children }: { children: React.ReactNode }) {
  await requireRole(['Meta Manager', 'Meta Agent', 'Meta Content', 'Meta Analyst'])
  // The company switcher lives in the app-shell sidebar now and scopes the
  // whole app; this layout only guarantees a company context cookie exists.
  return (
    <CompanyBootstrap>
      {children}
    </CompanyBootstrap>
  )
}