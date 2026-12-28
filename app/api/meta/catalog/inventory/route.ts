import { NextRequest } from 'next/server'
import { z } from 'zod'
import { ERP_METHODS } from '@/lib/config'
import { proxyErpJson } from '@/lib/api/erp-proxy'
import type { Role } from '@/lib/types'

export const dynamic = 'force-dynamic'

const ROLES: Role[] = ['Meta Manager', 'Meta Content']

const schema = z.object({
  company: z.string().optional(),
  product_id: z.string().min(1),
  in_stock: z.boolean(),
  price: z.union([z.number().nonnegative(), z.string()]).optional(),
})

/** Inventory/price update: workshop.api.meta_catalog.update_inventory. */
export async function POST(request: NextRequest) {
  return proxyErpJson(request, ERP_METHODS.metaCatalogUpdateInventory, { method: 'POST', roles: ROLES, schema })
}