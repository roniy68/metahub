import { NextRequest } from 'next/server'
import { z } from 'zod'
import { ERP_METHODS } from '@/lib/config'
import { proxyErpJson } from '@/lib/api/erp-proxy'
import type { Role } from '@/lib/types'

export const dynamic = 'force-dynamic'

/** All Meta roles may unsubscribe from web push. */
const ROLES: Role[] = ['Meta Manager', 'Meta Agent', 'Meta Content', 'Meta Analyst']

const schema = z.object({
  company: z.string().optional(),
  endpoint: z.string().min(1),
})

/** Remove the stored push subscription: workshop.api.meta_push.unsubscribe. */
export async function POST(request: NextRequest) {
  return proxyErpJson(request, ERP_METHODS.metaPushUnsubscribe, { method: 'POST', roles: ROLES, schema })
}