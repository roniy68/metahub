import { NextRequest } from 'next/server'
import { z } from 'zod'
import { ERP_METHODS } from '@/lib/config'
import { proxyErpJson } from '@/lib/api/erp-proxy'

export const dynamic = 'force-dynamic'
const schema = z.object({
  id: z.string().optional(),
  company: z.string().optional(),
  name: z.string().min(1).max(140),
  channel: z.string().min(1),
  status: z.enum(['Draft', 'Queued', 'Sending', 'Sent', 'Failed']).optional(),
  audienceTag: z.string().optional(),
  templateName: z.string().optional(),
  languageCode: z.string().optional(),
  message: z.string().optional(),
  scheduledAt: z.string().optional(),
  confirm: z.boolean().optional(),
  reason: z.string().optional(),
})

export async function GET(request: NextRequest) { return proxyErpJson(request, ERP_METHODS.metaBroadcasts, { roles: ['Meta Manager'], includeCompany: true }) }
export async function POST(request: NextRequest) { return proxyErpJson(request, ERP_METHODS.metaBroadcastSave, { method: 'POST', roles: ['Meta Manager'], schema, includeCompany: true }) }
