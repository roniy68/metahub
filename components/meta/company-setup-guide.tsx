'use client'

import { useMemo, useState } from 'react'
import { CheckCircle2, ChevronDown, Circle, ExternalLink, ShieldCheck, Sparkles } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import type { MetaIntegrationStatus } from '@/lib/types'

type GuideStep = NonNullable<MetaIntegrationStatus['setupSteps']>[number]

/** Permissions that require Meta App Review before production use, per capability. */
const REVIEW_PERMISSIONS: Record<string, string[]> = {
  whatsapp: ['whatsapp_business_management', 'whatsapp_business_messaging', 'whatsapp_business_manage_events'],
  messenger: ['pages_messaging', 'pages_manage_metadata'],
  instagramMessaging: ['instagram_manage_messages'],
  leadAds: ['leads_retrieval'],
  campaigns: ['ads_management', 'ads_read'],
  catalogues: ['catalog_management'],
}

function stepNeedsReview(step: GuideStep) {
  const perms = REVIEW_PERMISSIONS[step.id] ?? []
  if (!perms.length) return false
  return perms.some((p) => p.endsWith('_management') || p.includes('messages') || p === 'leads_retrieval' || p === 'ads_management')
}

export function CompanySetupGuide({ status, company }: { status: MetaIntegrationStatus | null; company?: string }) {
  const [expanded, setExpanded] = useState<string | null>(null)

  const steps = useMemo(() => status?.setupSteps ?? [], [status])
  const capabilitySetup = useMemo(() => status?.capabilitySetup ?? {}, [status])

  const { ready, total, progress } = useMemo(() => {
    const total = steps.length
    const ready = steps.filter((s) => s.ready).length
    return { ready, total, progress: total ? Math.round((ready / total) * 100) : 0 }
  }, [steps])

  if (!status) {
    return (
      <Card className="glass">
        <CardContent className="p-6 text-sm text-slate-500">Loading setup guide…</CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-5">
      <Card className="glass overflow-hidden">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Sparkles className="size-5 text-[#0084ff]" />
                Setup guide {company ? <span className="text-sm font-medium text-slate-500">· {company}</span> : null}
              </CardTitle>
              <CardDescription>
                {ready} of {total} steps ready for this company. Complete the highlighted steps in order.
              </CardDescription>
            </div>
            <div className="flex items-center gap-3">
              <div className="h-2 w-40 overflow-hidden rounded-full bg-slate-200">
                <div className="h-full rounded-full bg-gradient-to-r from-[#0084ff] to-[#7855ff] transition-all" style={{ width: `${progress}%` }} />
              </div>
              <span className="text-sm font-semibold text-slate-700">{progress}%</span>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-2">
          {steps.length ? steps.map((step, index) => {
            const open = expanded === step.id
            const review = stepNeedsReview(step)
            return (
              <div key={step.id} className={`rounded-xl border px-3 py-2.5 transition ${step.ready ? 'border-emerald-200 bg-emerald-50/60' : 'border-slate-200 bg-white'}`}>
                <button
                  type="button"
                  className="flex w-full flex-wrap items-center gap-3 text-left"
                  onClick={() => setExpanded(open ? null : step.id)}
                  aria-expanded={open}
                >
                  <span className="flex size-6 items-center justify-center rounded-full text-xs font-bold">
                    {step.ready ? <CheckCircle2 className="size-5 text-emerald-600" /> : <Circle className="size-5 text-slate-300" />}
                  </span>
                  <span className="text-xs font-semibold text-slate-400">{index + 1}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-slate-900">{step.label}</span>
                    {!step.ready && step.action ? <span className="block text-xs text-slate-500">{step.action}</span> : null}
                  </span>
                  <span className="flex items-center gap-2">
                    {review && !step.ready ? <Badge className="bg-amber-100 text-amber-800">App Review</Badge> : null}
                    <Badge variant={step.ready ? 'secondary' : 'outline'} className={step.ready ? 'bg-emerald-100 text-emerald-800' : ''}>
                      {step.ready ? 'Ready' : step.external ? 'Needs Meta action' : 'Action needed'}
                    </Badge>
                    <ChevronDown className={`size-4 text-slate-400 transition ${open ? 'rotate-180' : ''}`} />
                  </span>
                </button>
                {open ? (
                  <div className="mt-2 space-y-2 rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
                    {step.action ? <p><span className="font-semibold text-slate-700">What to do:</span> {step.action}</p> : null}
                    {capabilitySetup[step.id]?.permissions?.length ? (
                      <p><span className="font-semibold text-slate-700">Permissions:</span> {capabilitySetup[step.id].permissions.join(', ')}</p>
                    ) : null}
                    {capabilitySetup[step.id]?.assets?.length ? (
                      <p><span className="font-semibold text-slate-700">Assets:</span> {capabilitySetup[step.id].assets.join(', ')}</p>
                    ) : null}
                    {review ? (
                      <p className="text-amber-700">
                        <ShieldCheck className="mr-1 inline size-3.5" />
                        Some permissions for this capability require Meta App Review before production. Prepare a screen recording showing where they are used.
                      </p>
                    ) : null}
                  </div>
                ) : null}
              </div>
            )
          }) : (
            <p className="text-sm text-slate-500">No setup steps reported for this company yet. Connect an account to populate the guide.</p>
          )}
        </CardContent>
      </Card>

      {status.missingCapabilities?.length ? (
        <Card className="glass">
          <CardHeader>
            <CardTitle>Capabilities to unlock</CardTitle>
            <CardDescription>Backend guidance for each missing capability. Follow the action, then reauthorize this company connection.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 md:grid-cols-2">
            {status.missingCapabilities.map((name) => {
              const guide = capabilitySetup[name]
              return (
                <div key={name} className="rounded-xl border border-slate-200 bg-white p-3 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold text-slate-900">{guide?.label ?? name}</p>
                    <Badge variant="outline">Locked</Badge>
                  </div>
                  {guide?.permissions?.length ? <p className="mt-1 text-xs text-slate-500">Permissions: {guide.permissions.join(', ')}</p> : null}
                  {guide?.assets?.length ? <p className="mt-1 text-xs text-slate-500">Assets: {guide.assets.join(', ')}</p> : null}
                  {guide?.action ? <p className="mt-1 text-xs text-slate-600">{guide.action}</p> : null}
                </div>
              )
            })}
          </CardContent>
        </Card>
      ) : null}

      <Card className="glass">
        <CardHeader>
          <CardTitle>Human-interaction checklist</CardTitle>
          <CardDescription>Things only a person can do — in Meta Business Suite, not in MetaHub.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <HumanStep done={!!status.appIdConfigured} label="Create a Meta App at developers.facebook.com and paste the App ID + Secret into CRM settings." />
          <HumanStep done={!!status.loginConfigurationConfigured} label="Create a Login for Business configuration and save its ID. Assign the Business Manager assets to it." />
          <HumanStep done={!!status.webhookTokenConfigured} label="Generate the webhook verify token here, then register the callback URL in the Meta App dashboard." />
          <HumanStep done={status.missingCapabilities?.length === 0} label="Request App Review for any advanced access permissions flagged above (recording required)." />
          <HumanStep done={!!status.authorizationConfigured} label="Authorize the company connection once via OAuth, then confirm assets appear below." />
          <p className="pt-1 text-xs text-slate-500">
            Callback URL:{' '}
            <a className="break-all font-mono text-[#0084ff] hover:underline" href={status.callbackUrl} target="_blank" rel="noreferrer">
              {status.callbackUrl || '—'} <ExternalLink className="inline size-3" />
            </a>
          </p>
        </CardContent>
      </Card>
    </div>
  )
}

function HumanStep({ done, label }: { done: boolean; label: string }) {
  return (
    <div className="flex items-start gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2">
      {done ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" /> : <Circle className="mt-0.5 size-4 shrink-0 text-slate-300" />}
      <p className={done ? 'text-slate-400 line-through' : 'text-slate-700'}>{label}</p>
    </div>
  )
}

