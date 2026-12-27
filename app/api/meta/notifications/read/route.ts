import { NextRequest } from 'next/server'
import { z } from 'zod'
import { ERP_METHODS } from '@/lib/config'
import { proxyErpJson } from '@/lib/api/erp-proxy'
import type { Role } from '@/lib/types'

export const dynamic = 'force-dynamic'

const ROLES: Role[] = ['Meta Manager', 'Meta Agent', 'Meta Content', 'Meta Analyst']

const schema = z
  .object({ name: z.string().min(1).optional(), all: z.boolean().optional() })
  .refine((value) => Boolean(value.name) || value.all === true, {
    message: 'Provide a notification name or set all to true',
  })

/** Mark one notification read (`{ name }`) or all for the company (`{ all: true }`). */
export async function POST(request: NextRequest) {
  // Peek at the body to choose the ERP method without consuming the original request stream.
  let markAll = false
  try {
    const peek = (await request.clone().json().catch(() => ({}))) as { all?: boolean }
    markAll = peek?.all === true
  } catch {
    markAll = false
  }

  const erpPath = markAll
    ? ERP_METHODS.metaNotificationMarkAllRead
    : ERP_METHODS.metaNotificationMarkRead

  return proxyErpJson(request, erpPath, { method: 'POST', roles: ROLES, schema, includeCompany: true })
}