import { requireRole } from '@/lib/auth/session'
import { CompanyBootstrap } from '@/components/meta/company-bootstrap'
import { CompanySwitcher } from '@/components/meta/company-switcher'

export default async function MetaLayout({ children }: { children: React.ReactNode }) {
  await requireRole(['Meta Manager', 'Meta Agent', 'Meta Content', 'Meta Analyst'])
  return (
    <CompanyBootstrap>
      <CompanySwitcher />
      {children}
    </CompanyBootstrap>
  )
}