import { NextRequest } from 'next/server'
import { z } from 'zod'
import { ERP_METHODS } from '@/lib/config'
import { proxyErpJson } from '@/lib/api/erp-proxy'

export const dynamic = 'force-dynamic'
const schema = z.object({
  id: z.string().optional(),
  name: z.string().optional(),
  broadcast: z.string().optional(),
  company: z.string().optional(),
  confirm: z.boolean().optional(),
  dry_run: z.boolean().optional(),
  dryRun: z.boolean().optional(),
  reason: z.string().optional(),
})

export async function POST(request: NextRequest) {
  return proxyErpJson(request, ERP_METHODS.metaBroadcastDispatch, { method: 'POST', roles: ['Meta Manager'], schema, includeCompany: true })
}
