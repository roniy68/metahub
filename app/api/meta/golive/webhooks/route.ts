import { NextRequest } from 'next/server'
import { z } from 'zod'
import { ERP_METHODS } from '@/lib/config'
import { proxyErpJson } from '@/lib/api/erp-proxy'

export const dynamic = 'force-dynamic'

const registerSchema = z.object({ fields: z.string().optional() })

/** GET: current app-level webhook subscriptions. POST: subscribe the app to webhook fields. */
export async function GET(request: NextRequest) {
  return proxyErpJson(request, ERP_METHODS.metaGoliveSubscriptions, { method: 'GET', roles: ['Meta Manager'] })
}

export async function POST(request: NextRequest) {
  return proxyErpJson(request, ERP_METHODS.metaGoliveWebhookRegister, { method: 'POST', roles: ['Meta Manager'], schema: registerSchema })
}