'use client'

import { useState } from 'react'
import { Check, CheckCircle2, Copy, ExternalLink, RotateCcw } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { useLocalStorageState } from '@/hooks/use-local-storage-state'

type GuideStep = {
  id: string
  title: string
  where: string
  detail: string
  link?: { href: string; label: string }
  copyValue?: string
  copies?: { label: string; value: string }[]
  answers?: { q: string; a: string }[]
}

/**
 * Overlay checklist that walks a manager through creating and configuring their
 * own Meta app at developers.facebook.com while filling in the "Own app for
 * this company" credential form. Progress persists per company in localStorage —
 * nothing secret is stored there; only ticked step ids.
 */
export function DevConsoleGuide({ open, onOpenChange, callbackUrl, company }: { open: boolean; onOpenChange: (open: boolean) => void; callbackUrl?: string | null; company?: string }) {
  const [done, setDone] = useLocalStorageState<Record<string, boolean>>(`metahub-dev-console-guide-${company || 'none'}`, {})
  const [copied, setCopied] = useState<string | null>(null)
  // Production origin for the legal-URL copy chips. The dialog content only
  // mounts after a client-side click, so reading window here is hydration-safe.
  const [origin] = useState(() => (typeof window === 'undefined' ? '' : window.location.origin))

  const steps: GuideStep[] = [
    {
      id: 'create',
      title: 'Create the app',
      where: 'developers.facebook.com/apps',
      detail: 'Click Create App, choose the Business use case, name it after the company (e.g. JetourBD), and link the business portfolio that owns the verified assets.',
      link: { href: 'https://developers.facebook.com/apps', label: 'Open App Dashboard' },
    },
    {
      id: 'login-product',
      title: 'Add Facebook Login for Business',
      where: 'App dashboard → Add products',
      detail: 'Add the Facebook Login for Business product, create a login configuration, and select the permissions you need (pages_show_list, pages_messaging, business_management, whatsapp_business_messaging, whatsapp_business_management, ads_management, catalog_management, leads_retrieval). Copy the configuration ID — MetaHub Step 1 requires it and OAuth will not start without it.',
    },
    {
      id: 'login-variation',
      title: 'Choose the login variation (permanent per configuration)',
      where: 'App dashboard → Facebook Login for Business → login configuration',
      detail: 'When creating a Facebook Login for Business configuration Meta asks you to choose a variation. This cannot be changed later — a different variation means creating another configuration. An app can have more than one, so if you need both experiences, create one configuration of each:',
      answers: [
        { q: 'General — what does it do?', a: 'The standard "log in and grant my app access" flow: the client logs in, picks business assets (Pages, ad accounts, Instagram) and approves permissions. Choose General for managing Pages, ads, catalogs and leads — this is the configuration ID MetaHub stores on the company connection (Setup → Step 1 "Login configuration ID (General variation)") and uses for the OAuth connect flow.' },
        { q: 'WhatsApp Embedded Signup — what does it do?', a: 'A guided flow that sets up or connects the client\'s WhatsApp Business account and phone number, so they can send/receive WhatsApp messages through your app. You also select which products to include (e.g. Cloud API, Marketing Messages). Choose this variation when clients must onboard their WhatsApp numbers via your product — MetaHub\'s embedded signup onboarding depends on it.' },
        { q: 'What if I need both?', a: 'Create two configurations in the same app — one General, one WhatsApp Embedded Signup. Each gets its own configuration ID and cannot be converted later. MetaHub has a dedicated field for each: Setup → Step 1 "Login configuration ID (General variation)" feeds the OAuth connect flow, and "Embedded signup configuration ID (WhatsApp variation)" boots the WhatsApp embedded-signup onboarding. Both fields exist on the company connection and on the shared platform app form. Clients who need both go through both flows once. The embedded field is optional — leave it blank and everything except WhatsApp embedded-signup onboarding still works.' },
        { q: 'The console shows "Label" / "Label2" as the option names — is something broken?', a: 'No — those are stray placeholder labels in Meta\'s console UI, not the variation names. The two options are General and WhatsApp Embedded Signup.' },
      ],
    },
    {
      id: 'advanced-access',
      title: 'Request Advanced Access + answer the data-handling questionnaire',
      where: 'App dashboard → App Review → Permissions & Features',
      detail: 'Facebook Login for Business needs Advanced Access on public_profile (Standard Access only works for developers/testers on the app). Click "Get Advanced Access" next to each permission you use, then answer Meta\'s data-handling questionnaire. These answers are a legal statement to Meta — answer them truthfully for your business:',
      answers: [
        { q: 'Do you have data processors/service providers with access to Platform Data?', a: 'Yes, if any vendor you use can access user data — then list every one: your hosting provider (e.g. Vercel), the server hosting the Frappe ERP database, and any email/messaging processor. Only list providers you actually use; Meta cross-checks this against your app\'s data flows.' },
        { q: 'Who is the person/entity responsible for all Platform Data (the data controller)?', a: 'The legal entity that owns the Meta business portfolio — enter the registered company name (not an individual employee). This entity carries the compliance burden for all Platform Data your app touches.' },
        { q: 'Country in which you operate / the entity is registered', a: 'The country of the registered entity (e.g. Bangladesh for a BD-registered company). Must match the business portfolio registration.' },
        { q: 'Have you provided user personal data to public authorities in response to national security requests in the past 12 months?', a: 'Answer truthfully. If you have never received or responded to such a request, select "No". Never select a count you cannot evidence — Meta can audit this and revoke Advanced Access for misrepresentation.' },
        { q: 'Which policies/processes do you have in place for public-authority requests? (check all that apply)', a: 'Check only what genuinely exists. Before ticking anything, adopt these four internally (a one-page policy is enough): (1) required review of the legality of every request, (2) a provision to challenge unlawful requests, (3) a data minimization policy — share the least data lawfully possible, (4) documentation of every request and your response/legal reasoning. Then tick exactly those four.' },
      ],
    },
    {
      id: 'credentials',
      title: 'Get the App ID and App secret',
      where: 'App dashboard → Settings → Basic',
      detail: 'Copy the App ID into Step 1, then click Generate next to App secret and paste it into the write-only secret field. The secret is stored server-side and never returned to the browser.',
    },
    {
      id: 'redirect',
      title: 'Add the OAuth redirect URI',
      where: 'App dashboard → Facebook Login → Settings',
      detail: 'Add the MetaHub callback URL below as a Valid OAuth Redirect URI. Without it Facebook rejects the connect attempt with a redirect_uri mismatch.',
      copyValue: callbackUrl || undefined,
    },
    {
      id: 'legal-urls',
      title: 'Register the legal URLs',
      where: 'App dashboard → Settings → Basic',
      detail: 'Meta will not grant Advanced Access for messaging/ads permissions without a public privacy policy, terms of service, and data-deletion page. Paste these URLs into the Basic settings (and the App Review → Permissions use-case answers). They must be publicly reachable with no login wall — Meta crawls them.',
      copies: [
        { label: 'Privacy policy URL', value: origin ? `${origin}/privacy-policy` : '/privacy-policy' },
        { label: 'Terms of service URL', value: origin ? `${origin}/terms` : '/terms' },
        { label: 'Data deletion URL', value: origin ? `${origin}/data-deletion` : '/data-deletion' },
      ],
    },
    {
      id: 'assets',
      title: 'Assign business assets',
      where: 'business.facebook.com → Business settings',
      detail: 'Make sure the Pages, WhatsApp numbers, and ad accounts you want in MetaHub belong to the linked business portfolio and are assigned to the app. Assets missing here are exactly what "Discover available assets" will not return.',
    },
    {
      id: 'webhooks',
      title: 'Register the webhook',
      where: 'App dashboard → Webhooks (Messenger/WhatsApp)',
      detail: 'After generating the verify token in MetaHub Step 2, paste the callback URL and verify token there and subscribe to the message and lead fields, so inbox events and Lead Ads payloads flow into MetaHub.',
    },
    {
      id: 'connect',
      title: 'Back to MetaHub',
      where: 'Setup wizard, Steps 1 and 4',
      detail: 'Save the company connection in Step 1, then press Connect Facebook in Step 4. Approve the consent dialog — the token is stored server-side, assets sync automatically, and the wizard steps tick themselves as each part succeeds.',
    },
  ]

  const doneCount = steps.filter((s) => done[s.id]).length

  async function copyText(key: string, value: string) {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(key)
      setTimeout(() => setCopied(null), 1500)
    } catch {
      // Clipboard blocked — the value is still selectable text.
    }
  }

  function toggle(id: string) {
    setDone((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl sm:max-w-2xl">
        <div className="flex items-start justify-between gap-3 pr-8">
          <div>
            <DialogTitle>Set up your own Meta app</DialogTitle>
            <DialogDescription>
              {company ? `${company} · ` : ''}Work through these steps in the Meta developers console, ticking each one off. {doneCount} of {steps.length} done.
            </DialogDescription>
          </div>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
          <div className="h-full rounded-full bg-gradient-to-r from-[#0084ff] to-[#7855ff] transition-all" style={{ width: `${(doneCount / steps.length) * 100}%` }} />
        </div>
        <div className="-mx-1 max-h-[55vh] space-y-2 overflow-y-auto px-1">
          {steps.map((step, index) => {
            const checked = !!done[step.id]
            return (
              <div key={step.id} className={`rounded-xl border px-3 py-2.5 transition ${checked ? 'border-emerald-200 bg-emerald-50/50' : 'border-slate-200 bg-white'}`}>
                <div className="flex items-start gap-3">
                  <button
                    type="button"
                    onClick={() => toggle(step.id)}
                    aria-pressed={checked}
                    className={`mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-bold transition ${checked ? 'border-emerald-300 bg-emerald-100 text-emerald-700' : 'border-slate-300 bg-white text-slate-400 hover:border-indigo-300 hover:text-indigo-500'}`}
                  >
                    {checked ? <Check className="size-3.5" /> : index + 1}
                  </button>
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className={`text-sm font-semibold ${checked ? 'text-slate-500 line-through' : 'text-slate-900'}`}>{step.title}</p>
                    <p className="text-xs font-medium text-indigo-600">{step.where}</p>
                    <p className="text-xs text-slate-600">{step.detail}</p>
                    {step.answers?.length ? (
                      <div className="space-y-1.5 rounded-lg border border-indigo-100 bg-indigo-50/40 p-2">
                        {step.answers.map((item) => (
                          <div key={item.q}>
                            <p className="text-xs font-semibold text-slate-700">Q: {item.q}</p>
                            <p className="text-xs text-slate-600">A: {item.a}</p>
                          </div>
                        ))}
                      </div>
                    ) : null}
                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      {step.link ? (
                        <a href={step.link.href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-xs font-medium text-slate-700 hover:border-indigo-300 hover:text-indigo-600">
                          <ExternalLink className="size-3" /> {step.link.label}
                        </a>
                      ) : null}
                      {step.copyValue ? (
                        <button type="button" onClick={() => copyText(step.id, step.copyValue as string)} className="inline-flex max-w-full items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-[11px] text-slate-700 hover:border-indigo-300">
                          <span className="truncate">{step.copyValue}</span>
                          {copied === step.id ? <Check className="size-3 shrink-0 text-emerald-600" /> : <Copy className="size-3 shrink-0" />}
                        </button>
                      ) : null}
                      {(step.copies ?? []).map((copy) => (
                        <button key={copy.label} type="button" onClick={() => copyText(copy.label, copy.value)} className="inline-flex max-w-full items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] text-slate-700 hover:border-indigo-300">
                          <span className="font-medium">{copy.label}:</span>
                          <span className="truncate font-mono">{copy.value}</span>
                          {copied === copy.label ? <Check className="size-3 shrink-0 text-emerald-600" /> : <Copy className="size-3 shrink-0" />}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-slate-500">
            <CheckCircle2 className="mr-1 inline size-3.5 text-emerald-600" />
            Ticks are saved on this device only. Secrets stay in the form fields — never in this checklist.
          </p>
          <Button variant="ghost" size="sm" onClick={() => setDone({})}>
            <RotateCcw className="size-3.5" /> Reset checklist
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}