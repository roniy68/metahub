'use client'

import { useCallback, useEffect, useState } from 'react'
import { ArrowDown, ArrowUp, Plus, Radio, RefreshCw, Trash2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { getApiErrorMessage } from '@/lib/api/client'
import { metaApi } from '@/lib/meta/client'
import type { MetaAutomationRule, MetaAutomationStep } from '@/lib/types'

type Trigger = 'Message Received' | 'Lead Received' | 'Comment Received'
type Draft = { id?: string; name: string; trigger: Trigger; channel: string; channelType: string; keyword: string; replyText: string; templateName: string; languageCode: string; tag: string; enabled: boolean; steps: MetaAutomationStep[] }

const emptyStep = (): MetaAutomationStep => ({ delay_seconds: 0 })
const empty: Draft = { name: '', trigger: 'Message Received', channel: '', channelType: '', keyword: '', replyText: '', templateName: '', languageCode: '', tag: '', enabled: true, steps: [] }

function stepsOf(rule: MetaAutomationRule): MetaAutomationStep[] {
  const steps = rule.steps
  if (!Array.isArray(steps)) return []
  return steps.map((step) => ({
    delay_seconds: Number(step.delay_seconds ?? 0) || 0,
    reply_text: step.reply_text ?? '',
    template_name: step.template_name ?? '',
    language_code: step.language_code ?? '',
  }))
}

function summarizeStep(step: MetaAutomationStep): string {
  const delay = Number(step.delay_seconds ?? 0) || 0
  const content = step.template_name ? `template: ${step.template_name}` : step.reply_text ? 'reply text' : 'no content'
  return delay > 0 ? `+${delay}s · ${content}` : `immediate · ${content}`
}

export function AutomationsClient() {
  const [draft, setDraft] = useState<Draft>(empty)
  const [status, setStatus] = useState('')
  const [items, setItems] = useState<MetaAutomationRule[]>([])
  const [loading, setLoading] = useState(false)
  const [templateNames, setTemplateNames] = useState<string[]>([])

  useEffect(() => {
    let active = true
    metaApi.status().then((res) => {
      const waba = (res.channels ?? []).find((c) => c.type === 'WhatsApp Business Account')
      if (!waba || !active) return
      return metaApi.assetObjects({ channel: waba.id, object_type: 'message_templates', limit: 100 }).then((tplRes) => {
        if (!active) return
        const names = ((tplRes.data ?? []) as Array<Record<string, string>>).map((t) => t.name).filter((n): n is string => Boolean(n))
        if (names.length) setTemplateNames(names)
      }).catch(() => undefined)
    }).catch(() => undefined)
    return () => { active = false }
  }, [])

  const load = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true)
    try { const res = await metaApi.automations({ page: 1, page_size: 50 }); setItems(res.data ?? []) }
    catch (err) { setStatus(getApiErrorMessage(err)) }
    finally { if (showLoading) setLoading(false) }
  }, [])
  useEffect(() => {
    let active = true
    metaApi.automations({ page: 1, page_size: 50 }).then((res) => { if (active) setItems(res.data ?? []) }).catch((err) => { if (active) setStatus(getApiErrorMessage(err)) })
    return () => { active = false }
  }, [])

  function updateStep(index: number, patch: Partial<MetaAutomationStep>) {
    setDraft((prev) => ({ ...prev, steps: prev.steps.map((step, i) => (i === index ? { ...step, ...patch } : step)) }))
  }

  function addStep() {
    setDraft((prev) => ({ ...prev, steps: [...prev.steps, emptyStep()] }))
  }

  function removeStep(index: number) {
    setDraft((prev) => ({ ...prev, steps: prev.steps.filter((_, i) => i !== index) }))
  }

  function moveStep(index: number, offset: number) {
    setDraft((prev) => {
      const next = [...prev.steps]
      const target = index + offset
      if (target < 0 || target >= next.length) return prev
      ;[next[index], next[target]] = [next[target], next[index]]
      return { ...prev, steps: next }
    })
  }

  /**
   * Ordered steps -> save payload. Step 0 always sends immediately (delay 0),
   * later steps wait their `delay_seconds` after the previous one. Step 0 is
   * mirrored into the legacy top-level replyText/templateName/languageCode
   * fields so older backend behaviour keeps working.
   */
  function buildPayload(): Record<string, unknown> {
    const steps = draft.steps
      .map((step, index) => ({
        delay_seconds: index === 0 ? 0 : Math.max(0, Math.round(Number(step.delay_seconds ?? 0) || 0)),
        reply_text: step.reply_text?.trim() || undefined,
        template_name: step.template_name?.trim() || undefined,
        language_code: step.language_code?.trim() || undefined,
      }))
      .filter((step) => step.reply_text || step.template_name)

    const first = steps[0]
    return {
      ...draft,
      steps,
      replyText: steps.length ? first?.reply_text ?? draft.replyText : draft.replyText,
      templateName: steps.length ? first?.template_name ?? draft.templateName : draft.templateName,
      languageCode: steps.length ? first?.language_code ?? draft.languageCode : draft.languageCode,
    }
  }

  async function save() {
    try {
      await metaApi.saveAutomation(buildPayload())
      setStatus('Automation rule saved. Step 1 sends immediately on a matching inbound event; later steps wait their delay after the previous one.')
      setDraft(empty); await load()
    } catch (err) { setStatus(getApiErrorMessage(err)) }
  }

  return (
    <div className="grid gap-4 xl:grid-cols-[420px_minmax(0,1fr)]">
      <Card>
        <CardHeader>
          <CardTitle>Automation rule</CardTitle>
          <CardDescription>
            On an inbound message/comment, enabled rules tag conversations and run their ordered steps: step 1 sends immediately, each later step waits its delay (seconds) after the previous one. Steps without content are skipped.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Input placeholder="Rule name" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
          <select className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm" value={draft.trigger} onChange={(e) => setDraft({ ...draft, trigger: e.target.value as Trigger })}>
            <option>Message Received</option><option>Lead Received</option><option>Comment Received</option>
          </select>
          <Input placeholder="Channel ID (CW Meta Channel) — required for external replies" value={draft.channel} onChange={(e) => setDraft({ ...draft, channel: e.target.value })} />
          <Input placeholder="Channel type (optional)" value={draft.channelType} onChange={(e) => setDraft({ ...draft, channelType: e.target.value })} />
          <Input placeholder="Keyword contains (optional)" value={draft.keyword} onChange={(e) => setDraft({ ...draft, keyword: e.target.value })} />

          <div className="space-y-2 rounded-lg border border-slate-200 p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold uppercase tracking-[0.12em] text-slate-500">Reply steps ({draft.steps.length})</p>
              <Button size="sm" variant="outline" onClick={addStep}><Plus className="size-3.5" />Add step</Button>
            </div>
            {!draft.steps.length ? (
              <p className="text-xs text-slate-500">No steps yet — add one, or use the single-step fields below (they become step 1 on save).</p>
            ) : null}
            {draft.steps.map((step, index) => (
              <div key={index} className="space-y-2 rounded-lg bg-slate-50 p-2">
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="outline">{index === 0 ? 'Step 1 · immediate' : `Step ${index + 1}`}</Badge>
                  <div className="flex items-center gap-1">
                    <Button size="icon-sm" variant="outline" onClick={() => moveStep(index, -1)} disabled={index === 0} aria-label="Move step up"><ArrowUp className="size-3.5" /></Button>
                    <Button size="icon-sm" variant="outline" onClick={() => moveStep(index, 1)} disabled={index === draft.steps.length - 1} aria-label="Move step down"><ArrowDown className="size-3.5" /></Button>
                    <Button size="icon-sm" variant="outline" onClick={() => removeStep(index)} aria-label="Remove step"><Trash2 className="size-3.5" /></Button>
                  </div>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <Input
                    type="number"
                    min={0}
                    max={86400}
                    placeholder={index === 0 ? 'Delay (seconds, forced to 0)' : 'Delay after previous step (seconds)'}
                    value={index === 0 ? 0 : String(step.delay_seconds ?? 0)}
                    disabled={index === 0}
                    onChange={(e) => updateStep(index, { delay_seconds: Number(e.target.value) || 0 })}
                  />
                  <Input placeholder="Language code (e.g. en_US)" value={step.language_code ?? ''} onChange={(e) => updateStep(index, { language_code: e.target.value })} />
                </div>
                <Input placeholder="Reply text (optional)" value={step.reply_text ?? ''} onChange={(e) => updateStep(index, { reply_text: e.target.value })} />
                <Input placeholder="Template name (optional)" list="meta-template-names" value={step.template_name ?? ''} onChange={(e) => updateStep(index, { template_name: e.target.value })} />
              </div>
            ))}
          </div>

          <Input placeholder="Reply text (optional)" value={draft.replyText} onChange={(e) => setDraft({ ...draft, replyText: e.target.value })} />
          <Input placeholder="Template name (optional)" list="meta-template-names" value={draft.templateName} onChange={(e) => setDraft({ ...draft, templateName: e.target.value })} />
          <Input placeholder="Language code (optional, e.g. en_US)" value={draft.languageCode} onChange={(e) => setDraft({ ...draft, languageCode: e.target.value })} />
          <datalist id="meta-template-names">{templateNames.map((name) => <option key={name} value={name} />)}</datalist>
          <Input placeholder="Tag to apply (optional)" value={draft.tag} onChange={(e) => setDraft({ ...draft, tag: e.target.value })} />
          <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={draft.enabled} onChange={(e) => setDraft({ ...draft, enabled: e.target.checked })} />Enabled</label>
          <div className="flex gap-2"><Button onClick={() => void save()} disabled={!draft.name.trim()}><Radio className="size-4" />Save rule</Button><Button variant="outline" onClick={() => setDraft(empty)}>New</Button></div>
          {status ? <p className="text-xs text-slate-500">{status}</p> : null}
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-3"><div><CardTitle>Rules</CardTitle><CardDescription>Configured automations for connected Meta channels. Click a rule to load its steps.</CardDescription></div><Button variant="outline" size="sm" onClick={() => void load()} disabled={loading}><RefreshCw className="size-4" />Refresh</Button></CardHeader>
        <CardContent className="space-y-3">
          {!items.length ? <p className="text-sm text-slate-500">No rules yet.</p> : items.map((item) => (
            <button key={item.id} className="w-full rounded-lg border border-slate-200 p-3 text-left hover:bg-slate-50" onClick={() => setDraft({ id: item.id, name: item.name, trigger: (item.trigger as Trigger) || 'Message Received', channel: item.channel || '', channelType: item.channelType || '', keyword: item.keyword || '', replyText: item.replyText || '', templateName: item.templateName || '', languageCode: item.languageCode || '', tag: item.tag || '', enabled: item.enabled !== false, steps: stepsOf(item) })}>
              <div className="flex items-center justify-between gap-2"><p className="font-medium text-slate-900">{item.name}</p><div className="flex gap-2"><Badge variant="outline">{item.trigger}</Badge><Badge variant={item.enabled === false ? 'secondary' : 'default'}>{item.enabled === false ? 'Disabled' : 'Enabled'}</Badge></div></div>
              <p className="mt-1 text-xs text-slate-500">{[item.keyword && `keyword: ${item.keyword}`, item.tag && `tag: ${item.tag}`].filter(Boolean).join(' · ') || 'No internal actions configured'}</p>
              {(item.steps ?? []).length ? (
                <p className="mt-1 text-xs text-slate-400">{(item.steps ?? []).map(summarizeStep).join(' → ')}</p>
              ) : (
                <p className="mt-1 text-xs text-slate-400">{[item.replyText && 'reply', item.templateName && `template: ${item.templateName}`].filter(Boolean).join(' · ') || 'No reply steps'}</p>
              )}
            </button>
          ))}
        </CardContent>
      </Card>
    </div>
  )
}