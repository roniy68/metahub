import { NextRequest } from 'next/server'
import { z } from 'zod'
import { ERP_METHODS } from '@/lib/config'
import { proxyErpJson } from '@/lib/api/erp-proxy'

export const dynamic = 'force-dynamic'

const originateSchema = z.object({
  to: z.string().min(6).max(32),
  extension: z.string().max(120).optional(),
  appointmentId: z.string().max(140).optional(),
  customerId: z.string().max(140).optional(),
  conversationId: z.string().max(140).optional(),
  leadId: z.string().max(140).optional(),
  customerName: z.string().max(255).optional(),
})

/** Originates a VoIP/SIP call through the configured telephony provider. */
export async function POST(request: NextRequest) {
  return proxyErpJson(request, ERP_METHODS.telephonyOriginate, { method: 'POST', roles: ['Meta Manager', 'Meta Agent'], schema: originateSchema })
}