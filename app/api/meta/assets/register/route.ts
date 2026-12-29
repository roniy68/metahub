import { NextRequest } from 'next/server'
import { z } from 'zod'
import { ERP_METHODS } from '@/lib/config'
import { proxyErpJson } from '@/lib/api/erp-proxy'

export const dynamic = 'force-dynamic'

const registerSchema = z.object({
  company: z.string().max(140).optional().nullable(),
  // Asset type must match ERP crm_meta.MANUAL_ASSET_TYPES.
  assetType: z.string().max(60),
  assetId: z.string().max(255),
  name: z.string().max(255).optional(),
  // Write-only: used for Graph verification of this request only; never stored here.
  token: z.string().max(8192).optional(),
  wabaId: z.string().max(140).optional(),
  phoneNumberId: z.string().max(140).optional(),
  pageId: z.string().max(140).optional(),
  notes: z.string().max(4000).optional().nullable(),
})

/** Manual asset registration when discovery cannot see an asset (WABA, page, ad account, ...). */
export async function POST(request: NextRequest) {
  return proxyErpJson(request, ERP_METHODS.metaRegisterManualAsset, { method: 'POST', roles: ['Meta Manager'], schema: registerSchema, includeCompany: true })
}