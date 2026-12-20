import { NextRequest } from 'next/server'
import { z } from 'zod'
import { ERP_METHODS } from '@/lib/config'
import { proxyErpJson } from '@/lib/api/erp-proxy'

export const dynamic = 'force-dynamic'
const schema = z.object({
  company: z.string().min(1).optional(),
  name: z.string().min(1).max(140).optional(),
  connection: z.string().min(1).optional(),
  scopes: z.string().optional(),
  return_to: z.string().url().optional(),
})
export async function POST(request: NextRequest) {
  return proxyErpJson(request, ERP_METHODS.metaConnectStart, { method: 'POST', roles: ['Meta Manager'], schema, includeCompany: true })
}
