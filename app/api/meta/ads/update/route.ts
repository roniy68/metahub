import { NextRequest } from 'next/server'
import { z } from 'zod'
import { ERP_METHODS } from '@/lib/config'
import { proxyErpJson } from '@/lib/api/erp-proxy'

export const dynamic = 'force-dynamic'
const schema = z.object({ channel: z.string().min(1), object_id: z.string().min(1), object_type: z.string().optional(), status: z.string().optional(), daily_budget: z.union([z.number(), z.string()]).optional(), lifetime_budget: z.union([z.number(), z.string()]).optional(), reason: z.string().min(1), confirm: z.boolean() })
export async function POST(request: NextRequest) {
  return proxyErpJson(request, ERP_METHODS.metaUpdateAdObject, { method: 'POST', roles: ['Meta Manager', 'Meta Content'], schema })
}
