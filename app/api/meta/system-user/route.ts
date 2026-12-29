import { NextRequest } from 'next/server'
import { z } from 'zod'
import { ERP_METHODS } from '@/lib/config'
import { proxyErpJson } from '@/lib/api/erp-proxy'

export const dynamic = 'force-dynamic'

const automationSchema = z.object({
  action: z.string().min(1).max(40),
  // Bootstrap token (used per request, never stored by this route). Optional:
  // the ERP falls back to the company's saved mode-aware credentials when omitted.
  // The ERP additionally requires a platform administrator; it remains the final boundary.
  bootstrapToken: z.string().max(8192).optional().or(z.literal('')),
  company: z.string().max(140).optional().nullable(),
  businessId: z.string().max(140).optional(),
  systemUserId: z.string().max(140).optional(),
  name: z.string().max(140).optional(),
  role: z.string().max(60).optional(),
  permissions: z.string().max(4096).optional(),
  assetId: z.string().max(140).optional(),
  assetType: z.string().max(60).optional(),
  method: z.string().max(10).optional(),
  path: z.string().max(500).optional(),
  params: z.string().max(20000).optional(),
  graphApiVersion: z.string().max(20).optional(),
})

/** Admin-only System User automation against the Graph API. */
export async function POST(request: NextRequest) {
  return proxyErpJson(request, ERP_METHODS.metaSystemUserAutomation, { method: 'POST', roles: ['Meta Manager'], schema: automationSchema })
}