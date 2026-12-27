'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Building2 } from 'lucide-react'
import { getCompanyContext, setCompanyContext } from '@/lib/api/client'
import { metaApi } from '@/lib/meta/client'

/**
 * Agency-mode company switcher for Meta surfaces. Lists companies the session
 * can reach (via `metaApi.status()`), highlights the active company context
 * cookie, and re-scopes server pages on switch via `router.refresh()`.
 * Hidden when there is zero or one company.
 */
export function CompanySwitcher() {
  const router = useRouter()
  const [companies, setCompanies] = useState<string[]>([])
  const [active, setActive] = useState('')

  useEffect(() => {
    let cancelled = false
    metaApi
      .status()
      .then((status) => {
        if (cancelled) return
        const list = status?.companies ?? []
        setCompanies(list)
        const current = getCompanyContext()
        setActive(current && list.includes(current) ? current : list[0] ?? '')
      })
      .catch(() => {
        if (!cancelled) setCompanies([])
      })
    return () => {
      cancelled = true
    }
  }, [])

  if (companies.length <= 1) return null

  function onChange(value: string) {
    setActive(value)
    setCompanyContext(value)
    router.refresh()
  }

  return (
    <div className="mb-4 flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 shadow-sm">
      <Building2 className="size-4 shrink-0 text-slate-400" />
      <label
        htmlFor="meta-company-switcher"
        className="text-[11px] font-bold tracking-[0.12em] text-slate-400 uppercase"
      >
        Company
      </label>
      <select
        id="meta-company-switcher"
        className="min-w-0 flex-1 bg-transparent text-sm font-medium text-slate-900 outline-none"
        value={active}
        onChange={(e) => onChange(e.target.value)}
      >
        {companies.map((company) => (
          <option key={company} value={company}>
            {company}
          </option>
        ))}
      </select>
    </div>
  )
}