import { NextRequest } from 'next/server'
import { z } from 'zod'
import { ERP_METHODS } from '@/lib/config'
import { proxyErpJson } from '@/lib/api/erp-proxy'

export const dynamic = 'force-dynamic'

const modeSchema = z.object({
  // Empty/omitted mode clears the company back to "unset" (advisory precedence).
  company: z.string().max(140).optional().nullable(),
  mode: z.string().max(80).optional().nullable(),
})

/** DB-backed per-company configuration mode: app_credentials | system_user_token | manual_assets. */
export async function POST(request: NextRequest) {
  return proxyErpJson(request, ERP_METHODS.metaSetConfigurationMode, { method: 'POST', roles: ['Meta Manager'], schema: modeSchema, includeCompany: true })
}