import { NextRequest } from 'next/server'
import { z } from 'zod'
import { ERP_METHODS } from '@/lib/config'
import { proxyErpJson } from '@/lib/api/erp-proxy'

export const dynamic = 'force-dynamic'
const schema = z.object({
  id: z.string().optional(),
  company: z.string().optional(),
  name: z.string().min(1).max(140),
  enabled: z.boolean().optional(),
  trigger: z.enum(['Message Received', 'Lead Received', 'Comment Received']).optional(),
  channel: z.string().optional(),
  channelType: z.string().optional(),
  keyword: z.string().optional(),
  replyText: z.string().optional(),
  templateName: z.string().optional(),
  languageCode: z.string().optional(),
  assignTo: z.string().optional(),
  tag: z.string().optional(),
  steps: z.array(z.object({
    delay_seconds: z.coerce.number().min(0).max(86_400),
    reply_text: z.string().optional(),
    template_name: z.string().optional(),
    language_code: z.string().optional(),
  })).max(20).optional(),
})

export async function GET(request: NextRequest) { return proxyErpJson(request, ERP_METHODS.metaAutomationRules, { roles: ['Meta Manager'], includeCompany: true }) }
export async function POST(request: NextRequest) { return proxyErpJson(request, ERP_METHODS.metaAutomationSave, { method: 'POST', roles: ['Meta Manager'], schema, includeCompany: true }) }
