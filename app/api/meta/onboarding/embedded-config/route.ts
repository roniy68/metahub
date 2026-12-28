import { NextRequest } from 'next/server'
import { ERP_METHODS } from '@/lib/config'
import { proxyErpJson } from '@/lib/api/erp-proxy'

export const dynamic = 'force-dynamic'

/**
 * Embedded signup configuration for the Meta Manager workspace:
 * workshop.api.meta_onboarding.get_embedded_config →
 * { enabled, config_id, app_id, version? }.
 * Only public identifiers (FB app id, embedded-signup config id) are exposed;
 * no secret ever crosses this boundary.
 */
export async function GET(request: NextRequest) {
  return proxyErpJson(request, ERP_METHODS.metaEmbeddedConfig, {
    method: 'GET',
    roles: ['Meta Manager'],
    includeCompany: true,
  })
}