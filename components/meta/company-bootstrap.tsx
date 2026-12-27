'use client'

import { useEffect, useState } from 'react'
import { getCompanyContext, setCompanyContext } from '@/lib/api/client'
import { metaApi } from '@/lib/meta/client'

/**
 * Ensures a company context cookie exists before Meta surfaces fetch data.
 * Without this, a direct visit to /meta/inbox (etc.) would fail with
 * COMPANY_REQUIRED until the user happens to open /meta setup first.
 */
export function CompanyBootstrap({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let active = true
    const ensure = async () => {
      if (getCompanyContext()) {
        if (active) setReady(true)
        return
      }
      try {
        const status = await metaApi.status()
        const first = status?.companies?.[0]
        if (first) setCompanyContext(first)
      } catch {
        // Company picker in the workspace will resolve context later.
      }
      if (active) setReady(true)
    }
    void ensure()
    return () => { active = false }
  }, [])

  if (!ready) return null
  return <>{children}</>
}