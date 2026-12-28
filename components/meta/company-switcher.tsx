'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Building2 } from 'lucide-react'
import { setCompanyContext } from '@/lib/api/client'
import { useCompanyContext } from '@/hooks/use-company-context'
import { metaApi } from '@/lib/meta/client'
import { cn } from '@/lib/utils'

/**
 * Agency-mode company switcher. The company context cookie is global: every
 * browser request carries it as `X-CW-Company`, so switching here re-scopes the
 * whole app, not just Meta pages. Always visible in the sidebar; shows a
 * "No company scope" placeholder when the session cannot reach any company.
 *
 * `variant="sidebar"` renders the dark frosted treatment used at the top of the
 * left sidebar; the default light treatment suits page headers.
 */
export function CompanySwitcher({ variant = 'light' }: { variant?: 'light' | 'sidebar' }) {
  const router = useRouter()
  const sidebar = variant === 'sidebar'
  const [companies, setCompanies] = useState<string[]>([])
  // Reactive: follows every company-context change app-wide, including the
  // workspace header select, so all switchers stay in sync.
  const active = useCompanyContext()

  useEffect(() => {
    let cancelled = false
    metaApi
      .status()
      .then((status) => {
        if (cancelled) return
        const list = status?.companies ?? []
        setCompanies(list)
      })
      .catch(() => {
        if (!cancelled) setCompanies([])
      })
    return () => {
      cancelled = true
    }
  }, [])

  function onChange(value: string) {
    setCompanyContext(value)
    router.refresh()
  }

  return (
    <div
      className={cn(
        'mb-4 flex items-center gap-2 rounded-lg px-3 py-2',
        sidebar
          ? 'border border-white/10 bg-white/5 backdrop-blur'
          : 'border border-slate-200 bg-white shadow-sm',
      )}
    >
      <Building2 className={cn('size-4 shrink-0', sidebar ? 'text-slate-400' : 'text-slate-400')} />
      <label
        htmlFor={sidebar ? 'meta-company-switcher-sidebar' : 'meta-company-switcher'}
        className={cn(
          'text-[11px] font-bold tracking-[0.12em] uppercase',
          sidebar ? 'text-slate-500' : 'text-slate-400',
        )}
      >
        Company
      </label>
      <select
        id={sidebar ? 'meta-company-switcher-sidebar' : 'meta-company-switcher'}
        className={cn(
          'min-w-0 flex-1 bg-transparent text-sm font-medium outline-none',
          sidebar ? 'text-slate-100' : 'text-slate-900',
        )}
        value={active}
        onChange={(e) => onChange(e.target.value)}
      >
        {companies.length === 0 ? <option value="">No company scope</option> : null}
        {companies.map((company) => (
          <option key={company} value={company} className="text-slate-900">
            {company}
          </option>
        ))}
      </select>
    </div>
  )
}