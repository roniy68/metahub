import { NextRequest } from 'next/server'
import { z } from 'zod'
import { ERP_METHODS } from '@/lib/config'
import { proxyErpJson } from '@/lib/api/erp-proxy'

export const dynamic = 'force-dynamic'
const schema = z.object({ channel: z.string().min(1), product_id: z.string().optional(), retailer_id: z.string().min(1), name: z.string().min(1), description: z.string().optional(), price: z.union([z.number(), z.string()]).optional(), currency: z.string().optional(), availability: z.string().optional(), condition: z.string().optional(), url: z.string().optional(), image_url: z.string().optional(), brand: z.string().optional(), category: z.string().optional(), reason: z.string().min(1), confirm: z.boolean() })
export async function POST(request: NextRequest) {
  return proxyErpJson(request, ERP_METHODS.metaSaveCatalogProduct, { method: 'POST', roles: ['Meta Manager', 'Meta Content'], schema })
}
