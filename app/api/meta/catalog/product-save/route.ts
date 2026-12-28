import { NextRequest } from 'next/server'
import { z } from 'zod'
import { ERP_METHODS } from '@/lib/config'
import { proxyErpJson } from '@/lib/api/erp-proxy'
import type { Role } from '@/lib/types'

export const dynamic = 'force-dynamic'

const ROLES: Role[] = ['Meta Manager', 'Meta Content']

const schema = z.object({
  company: z.string().optional(),
  product_id: z.string().optional(),
  name: z.string().min(1),
  title: z.string().optional(),
  description: z.string().optional(),
  price: z.union([z.number().nonnegative(), z.string()]).optional(),
  currency: z.string().optional(),
  image_url: z.string().optional(),
  status: z.string().optional(),
  in_stock: z.boolean().optional(),
})

/** Create/update a catalog product: workshop.api.meta_catalog.save_product. */
export async function POST(request: NextRequest) {
  return proxyErpJson(request, ERP_METHODS.metaCatalogSaveProduct, { method: 'POST', roles: ROLES, schema })
}