import { NextRequest } from 'next/server'
import { z } from 'zod'
import { ERP_METHODS } from '@/lib/config'
import { proxyErpJson } from '@/lib/api/erp-proxy'

export const dynamic = 'force-dynamic'
const schema = z.object({ channel: z.string().min(1), kind: z.string().optional(), limit: z.number().int().positive().max(100).optional() })
export async function POST(request: NextRequest) {
  return proxyErpJson(request, ERP_METHODS.metaSyncHistory, { method: 'POST', roles: ['Meta Manager'], schema })
}
