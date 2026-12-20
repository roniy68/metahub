import { NextRequest } from 'next/server'
import { z } from 'zod'
import { ERP_METHODS } from '@/lib/config'
import { proxyErpJson } from '@/lib/api/erp-proxy'

export const dynamic = 'force-dynamic'
const schema = z.object({
  id: z.string().optional(),
  company: z.string().optional(),
  contact_key: z.string().optional(),
  channel: z.string().min(1),
  external_user_id: z.string().optional(),
  display_name: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().optional(),
  locale: z.string().optional(),
  avatar_url: z.string().optional(),
  consent_status: z.enum(['Unknown', 'Opted In', 'Opted Out']).optional(),
  crm_lead: z.string().optional(),
  crm_customer: z.string().optional(),
  notes: z.string().optional(),
})

export async function POST(request: NextRequest) {
  return proxyErpJson(request, ERP_METHODS.metaInboxSaveContact, { method: 'POST', roles: ['Meta Manager'], schema, includeCompany: true })
}
