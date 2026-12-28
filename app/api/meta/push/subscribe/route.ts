import { NextRequest } from 'next/server'
import { z } from 'zod'
import { ERP_METHODS } from '@/lib/config'
import { proxyErpJson } from '@/lib/api/erp-proxy'
import type { Role } from '@/lib/types'

export const dynamic = 'force-dynamic'

/** All Meta roles may subscribe to web push. */
const ROLES: Role[] = ['Meta Manager', 'Meta Agent', 'Meta Content', 'Meta Analyst']

const schema = z.object({
  company: z.string().optional(),
  endpoint: z.string().min(1),
  keys: z.object({
    p256dh: z.string().min(1),
    auth: z.string().min(1),
  }),
  user_agent: z.string().max(1000).optional(),
})

/** Store the push subscription server-side: workshop.api.meta_push.subscribe.
 * Subscription JSON is persisted in Frappe only — never in browser storage. */
export async function POST(request: NextRequest) {
  return proxyErpJson(request, ERP_METHODS.metaPushSubscribe, { method: 'POST', roles: ROLES, schema })
}