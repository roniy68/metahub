import { z } from 'zod'

/**
 * Shared validation for the PUBLIC data-deletion request form.
 *
 * Used by both the browser form (instant feedback) and the BFF route
 * app/api/meta/data-deletion-request/route.ts (enforcement). The BFF is
 * deliberately unauthenticated: anyone can request erasure of their own data,
 * but the ERP method `workshop.api.meta_deletion.request_user` owns rate
 * limiting and identity verification (backend P-H).
 */

function optionalBoundedText(max: number) {
  return z.union([z.literal(''), z.string().trim().max(max)])
}

export const dataDeletionRequestSchema = z.object({
  email: z
    .email('Enter a valid email address so we can verify your erasure request.')
    .max(320, 'Email must be 320 characters or fewer.'),
  phone: optionalBoundedText(32),
  message: optionalBoundedText(2000),
  consent: z.literal(true, 'You must confirm you are requesting deletion of your own data.'),
})

export type DataDeletionRequestInput = z.infer<typeof dataDeletionRequestSchema>

/** First validation message, for inline form errors. */
export function firstSchemaMessage(error: z.ZodError): string {
  return error.issues[0]?.message ?? 'Invalid request payload'
}