import { NextRequest } from 'next/server'
import { z } from 'zod'
import { ERP_METHODS } from '@/lib/config'
import { proxyErpJson } from '@/lib/api/erp-proxy'

export const dynamic = 'force-dynamic'

const schema = z.object({
  company: z.string().optional(),
  provider: z.enum(['claude', 'openai', 'openrouter', 'custom']),
  model: z.string().max(200).optional(),
  /** Write-only: omit or empty string keeps the stored key. */
  api_key: z.string().max(4096).optional(),
  base_url: z.string().max(500).optional(),
  system_prompt: z.string().max(20_000).optional(),
  escalation_keywords: z.string().max(2000).optional(),
  enabled: z.boolean().optional(),
})

export async function GET(request: NextRequest) { return proxyErpJson(request, ERP_METHODS.metaAIGetSettings, { roles: ['Meta Manager'], includeCompany: true }) }
export async function POST(request: NextRequest) { return proxyErpJson(request, ERP_METHODS.metaAISaveSettings, { method: 'POST', roles: ['Meta Manager'], schema, includeCompany: true }) }