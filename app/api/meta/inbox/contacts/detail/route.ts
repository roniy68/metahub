import { NextRequest } from 'next/server'
import { z } from 'zod'
import { ERP_METHODS } from '@/lib/config'
import { proxyErpJson } from '@/lib/api/erp-proxy'

export const dynamic = 'force-dynamic'
const schema = z.object({
  contact: z.string().min(1),
  company: z.string().optional(),
})

export async function GET(request: NextRequest) {
  return proxyErpJson(request, ERP_METHODS.metaInboxContactDetail, { method: 'GET', roles: ['Meta Manager', 'Meta Agent'], schema, includeCompany: true })
}