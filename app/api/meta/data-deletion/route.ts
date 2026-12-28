import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

export const dynamic = 'force-dynamic'

/**
 * Meta data deletion callback.
 *
 * Meta posts deletion requests here for apps with stored user data. This handler
 * accepts and validates the payload shape and acknowledges with 200 so Meta does
 * not retry. Identifiers in the payload (email, phone, PSID) are never logged —
 * only field names are.
 *
 * Erasure itself is performed server-side by the Frappe backend
 * (workshop.api.meta_deletion.process_signed_request) once the signed callback
 * is verified there; this route stays a shape-validation acknowledgement.
 */

const looseSchema = z
  .object({
    entry: z.array(z.record(z.string(), z.unknown())).optional(),
    id: z.string().optional(),
    user: z.string().optional(),
    role: z.string().optional(),
    country: z.string().optional(),
    page_id: z.string().optional(),
    page_name: z.string().optional(),
    page: z.record(z.string(), z.unknown()).optional(),
    timestamp: z.union([z.string(), z.number()]).optional(),
    attestations: z.array(z.unknown()).optional(),
    actor_id: z.string().optional(),
    actor_type: z.string().optional(),
    type: z.string().optional(),
  })
  .catchall(z.unknown())

export async function POST(request: NextRequest) {
  let payload: unknown = null

  try {
    payload = await request.json()
  } catch {
    payload = null
  }

  const parsed = looseSchema.safeParse(payload)

  if (!parsed.success) {
    console.warn('[meta data-deletion] received an unparseable deletion callback payload')
    // Still acknowledge: refusing to answer would make Meta retry forever.
    return NextResponse.json({ status: 'received' }, { status: 200, headers: { 'Cache-Control': 'no-store' } })
  }

  // Log field names only — the payload contains user identifiers (email, phone,
  // PSID) that must never reach logs.
  console.warn(
    '[meta data-deletion] deletion callback received; fields present:',
    JSON.stringify(Object.keys(parsed.data ?? {})),
  )

  return NextResponse.json({ status: 'received' }, { status: 200, headers: { 'Cache-Control': 'no-store' } })
}