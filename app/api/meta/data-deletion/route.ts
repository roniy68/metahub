import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

export const dynamic = 'force-dynamic'

/**
 * Meta data deletion callback (Phase 4 stub).
 *
 * Meta posts deletion requests here for apps with stored user data. This handler
 * accepts and validates the payload, logs it, and acknowledges with 200 so Meta
 * does not retry. It is intentionally honest about what it does NOT do yet:
 *
 *   TODO(Phase 4 hardening):
 *     - Verify the request signature (app secret) before trusting the payload.
 *     - Persist the request in a dedicated store (e.g. CW Meta Deletion Request)
 *       instead of only writing to stdout logs.
 *     - Actually purge/erase the referenced user data and record the outcome.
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

  console.warn(
    '[meta data-deletion] Phase 4 stub: deletion request received but not yet processed (no signature verification, no persistent store).',
    JSON.stringify(parsed.data).slice(0, 4000),
  )

  return NextResponse.json({ status: 'received' }, { status: 200, headers: { 'Cache-Control': 'no-store' } })
}