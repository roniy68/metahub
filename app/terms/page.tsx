import type { Metadata } from 'next'
import Link from 'next/link'
import { AlertTriangle, FileText } from 'lucide-react'
import {
  termsContact,
  termsDocTitle,
  termsEffectiveDate,
  termsIntro,
  termsOperator,
  termsSections,
} from '@/lib/content/terms'

export const metadata: Metadata = {
  title: 'Terms of Service',
  description:
    'Terms of service for [PRODUCT NAME]: the rules for using the MetaHub Meta integration — accounts, acceptable use, Meta platform data, billing, and termination.',
  robots: { index: true, follow: true },
}

/**
 * PUBLIC route — intentionally NOT under app/(app)/ (which enforces requireUser()).
 * Meta App Review requires a publicly reachable Terms of Service URL (see
 * docs/15-app-review-submission.md §1) before Advanced Access permissions can
 * be requested. Must remain anonymously reachable.
 */
export default function TermsPage() {
  return (
    <main className="min-h-svh bg-slate-50">
      <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
        {/* DRAFT banner — keep visible until legal review resolves every placeholder. */}
        <div
          role="status"
          className="mb-6 flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900"
        >
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
          <p className="leading-6">
            <strong className="font-semibold">DRAFT — requires legal review before publication.</strong> This
            is a technical draft written by the engineering team to unblock Meta App Review. It is not legal
            advice; bracketed <code className="text-[0.8rem]">[PLACEHOLDER]</code> text must be resolved by
            qualified counsel before this URL is submitted to Meta. Do not submit for App Review while
            placeholders remain.
          </p>
        </div>

        <header className="mb-8">
          <div className="mb-3 flex items-center gap-2">
            <span className="flex size-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white">
              <FileText className="size-5" aria-hidden />
            </span>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-indigo-600">MetaHub</p>
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-950 sm:text-3xl">
            {termsDocTitle}
          </h1>
          <dl className="mt-4 space-y-1 text-sm text-slate-600">
            <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-2">
              <dt className="font-semibold text-slate-800">Effective date:</dt>
              <dd>{termsEffectiveDate}</dd>
            </div>
            <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-2">
              <dt className="font-semibold text-slate-800">Operator:</dt>
              <dd>{termsOperator}</dd>
            </div>
            <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-2">
              <dt className="font-semibold text-slate-800">Contact:</dt>
              <dd>{termsContact}</dd>
            </div>
          </dl>
          <p className="mt-4 text-sm leading-7 text-slate-600">{termsIntro}</p>
        </header>

        <nav aria-label="Terms contents" className="mb-8 rounded-xl border border-slate-200 bg-white p-4">
          <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.16em] text-slate-400">Contents</p>
          <ul className="grid gap-1 text-sm sm:grid-cols-2">
            {termsSections.map((section) => (
              <li key={section.id}>
                <a
                  href={`#${section.id}`}
                  className="text-indigo-600 underline-offset-4 hover:underline"
                >
                  {section.title}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="space-y-8">
          {termsSections.map((section) => (
            <section key={section.id} id={section.id} className="scroll-mt-6">
              <h2 className="mb-3 text-lg font-bold tracking-tight text-slate-950">{section.title}</h2>
              {section.body}
            </section>
          ))}
        </div>

        <footer className="mt-10 flex flex-col gap-2 border-t border-slate-200 pt-6 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex flex-wrap gap-x-4 gap-y-1">
            <Link href="/privacy-policy" className="font-medium text-indigo-600 underline underline-offset-4 hover:text-indigo-500">
              Privacy policy
            </Link>
            <Link href="/data-deletion" className="font-medium text-indigo-600 underline underline-offset-4 hover:text-indigo-500">
              Request data deletion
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