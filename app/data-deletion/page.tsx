import type { Metadata } from 'next'
import Link from 'next/link'
import { Trash2 } from 'lucide-react'
import { DataDeletionRequestForm } from '@/components/public/data-deletion-request-form'

export const metadata: Metadata = {
  title: 'Request data deletion',
  description:
    'Request erasure of personal data held by MetaHub via the Meta integration (WhatsApp, Messenger, Instagram, lead ads). Public form — no account required.',
  robots: { index: true, follow: true },
}

/**
 * PUBLIC route — intentionally NOT under app/(app)/ (which enforces requireUser()).
 * This URL is the "how to request deletion" entry Meta App Review requires
 * (docs/12-golive-operations.md §3.1) and must be anonymously reachable.
 */
export default function DataDeletionPage() {
  return (
    <main className="min-h-svh bg-slate-50">
      <div className="mx-auto w-full max-w-2xl px-4 py-10 sm:px-6 sm:py-14">
        <header className="mb-8">
          <div className="mb-3 flex items-center gap-2">
            <span className="flex size-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white">
              <Trash2 className="size-5" aria-hidden />
            </span>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-indigo-600">MetaHub</p>
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-950 sm:text-3xl">
            Request data deletion
          </h1>
          <p className="mt-3 text-sm leading-7 text-slate-600">
            Use this form to request erasure of personal data we hold about you through the Meta
            integration — WhatsApp messages, Messenger/Instagram conversations, lead-form submissions,
            and associated contact identifiers. No account is required. Requests are verified before
            erasure is completed; you will receive a ticket number to follow up with.
          </p>
        </header>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
          <DataDeletionRequestForm />
        </div>

        <footer className="mt-8 flex flex-col gap-2 border-t border-slate-200 pt-6 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex flex-wrap gap-x-4 gap-y-1">
            <span>
              Read how we handle data in our{' '}
              <Link href="/privacy-policy" className="font-medium text-indigo-600 underline underline-offset-4 hover:text-indigo-500">
                privacy policy
              </Link>
              .
            </span>
            <Link href="/terms" className="font-medium text-indigo-600 underline underline-offset-4 hover:text-indigo-500">
              Terms of service
            </Link>
          </p>
          <Link href="/login" className="font-medium text-slate-500 underline underline-offset-4 hover:text-slate-700">
            Sign in to MetaHub
          </Link>
        </footer>
      </div>
    </main>
  )
}