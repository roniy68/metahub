'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, Plus, Radio, RefreshCw, Search, Trash2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { useToaster } from '@/components/ui/toaster'
import { getApiErrorMessage } from '@/lib/api/client'
import { metaApi } from '@/lib/meta/client'
import type { MetaAutomationRule, MetaAutomationStep, MetaChannel } from '@/lib/types'

type Trigger = 'Message Received' | 'Lead Received' | 'Comment Received'
const TRIGGERS: Trigger[] = ['Message Received', 'Lead Received', 'Comment Received']
type Draft = { id?: string; name: string; trigger: Trigger; channel: string; channelType: string; keyword: string; replyText: string; templateName: string; languageCode: string; tag: string; enabled: boolean; steps: MetaAutomationStep[] }

const emptyStep = (): MetaAutomationStep => ({ delay_seconds: 0 })
const empty: Draft = { name: '', trigger: 'Message Received', channel: '', channelType: '', keyword: '', replyText: '', templateName: '', languageCode: '', tag: '', enabled: true, steps: [] }

function channelLabel(ch?: MetaChannel): string {
  if (!ch) return ''
  return [ch.name || ch.externalId, ch.type, ch.company].filter(Boolean).join(' · ')
}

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
  const toaster = useToaster()
  const [draft, setDraft] = useState<Draft>(empty)
  const [items, setItems] = useState<MetaAutomationRule[]>([])
  const [channels, setChannels] = useState<MetaChannel[]>([])
  const [templateNames, setTemplateNames] = useState<string[]>([])
  const [search, setSearch] = useState('')
  const [listLoading, setListLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  // Channels for the picker.
  useEffect(() => {
    let active = true
    metaApi.status().then((res) => { if (active) setChannels(res.channels ?? []) }).catch(() => undefined)
    return () => { active = false }
  }, [])

  const load = useCallback(async () => {
    try {
      const res = await metaApi.automations({ page: 1, page_size: 50 })
      setItems(res.data ?? [])
      setError('')
    } catch (err) {
      setError(getApiErrorMessage(err))
    } finally {
      setListLoading(false)
    }
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => { void load() }, 0)
    return () => clearTimeout(timer)
  }, [load])

  // Template names follow the selected channel when it is a WhatsApp account.
  // The reset happens in selectChannel (an event handler); the effect only
  // fetches asynchronously, avoiding a synchronous setState in the effect body.
  useEffect(() => {
    const ch = channels.find((c) => c.id === draft.channel)
    if (!ch || ch.type !== 'WhatsApp Business Account') return
    let active = true
    metaApi.assetObjects({ channel: ch.id, object_type: 'message_templates', limit: 100 })
      .then((res) => {
        if (!active) return
        const names = ((res.data ?? []) as Array<Record<string, string>>).map((t) => t.name).filter((n): n is string => Boolean(n))
        setTemplateNames(names)
      })
      .catch(() => undefined)
    return () => { active = false }
  }, [channels, draft.channel])

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    if (!term) return items
    return items.filter((item) => [item.name, item.keyword, item.tag].some((field) => (field || '').toLowerCase().includes(term)))
  }, [items, search])

  function selectChannel(channelId: string) {
    setTemplateNames([])
    const ch = channels.find((c) => c.id === channelId)
    setDraft((prev) => ({ ...prev, channel: channelId, channelType: ch?.type ?? '', templateName: '' }))
  }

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
    setBusy(true)
    try {
      await metaApi.saveAutomation(buildPayload())
      toaster.push({ id: 'automation-save', title: 'Automation saved', body: draft.id ? 'Rule updated — step 1 sends immediately on a matching inbound event.' : 'Rule created — step 1 sends immediately on a matching inbound event.', tone: 'success', durationMs: 6_000 })
      setDraft(empty)
      await load()
    } catch (err) {
      toaster.push({ id: 'automation-save', title: 'Save failed', body: getApiErrorMessage(err), tone: 'error', durationMs: 8_000 })
    } finally {
      setBusy(false)
    }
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
          <div className="space-y-1.5">
            <Label htmlFor="auto-name">Rule name</Label>
            <Input id="auto-name" placeholder="e.g. WhatsApp keyword → booking link" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="auto-trigger">Trigger</Label>
              <select id="auto-trigger" className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm shadow-xs" value={draft.trigger} onChange={(e) => setDraft({ ...draft, trigger: e.target.value as Trigger })}>
                {TRIGGERS.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="auto-channel">Channel</Label>
              <select id="auto-channel" className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm shadow-xs" value={draft.channel} onChange={(e) => selectChannel(e.target.value)}>
                <option value="">All channels</option>
                {channels.map((ch) => <option key={ch.id} value={ch.id}>{channelLabel(ch)}</option>)}
              </select>
              {channels.length ? null : <p className="text-xs text-slate-500">No Meta channels connected for this company yet.</p>}
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="auto-keyword">Keyword contains (optional)</Label>
            <Input id="auto-keyword" placeholder="Case-insensitive substring match on inbound text" value={draft.keyword} onChange={(e) => setDraft({ ...draft, keyword: e.target.value })} />
          </div>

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

          {!draft.steps.length ? (
            <div className="space-y-3 rounded-lg border border-dashed border-slate-200 p-3">
              <p className="text-xs font-bold uppercase tracking-[0.12em] text-slate-500">Single-step reply (becomes step 1)</p>
              <div className="space-y-1.5">
                <Label htmlFor="auto-reply">Reply text (optional)</Label>
                <Input id="auto-reply" value={draft.replyText} onChange={(e) => setDraft({ ...draft, replyText: e.target.value })} />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="auto-template">Template name (optional)</Label>
                  <Input id="auto-template" list="meta-template-names" value={draft.templateName} onChange={(e) => setDraft({ ...draft, templateName: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="auto-lang">Language code (optional)</Label>
                  <Input id="auto-lang" placeholder="en_US" value={draft.languageCode} onChange={(e) => setDraft({ ...draft, languageCode: e.target.value })} />
                </div>
              </div>
            </div>
          ) : null}
          <datalist id="meta-template-names">{templateNames.map((name) => <option key={name} value={name} />)}</datalist>
          <div className="space-y-1.5">
            <Label htmlFor="auto-tag">Tag to apply (optional)</Label>
            <Input id="auto-tag" placeholder="Tags applied conversations on trigger" value={draft.tag} onChange={(e) => setDraft({ ...draft, tag: e.target.value })} />
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" checked={draft.enabled} onChange={(e) => setDraft({ ...draft, enabled: e.target.checked })} />
            Rule enabled
          </label>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => void save()} disabled={!draft.name.trim() || busy}><Radio className="size-4" />{busy ? 'Saving…' : 'Save rule'}</Button>
            <Button variant="outline" onClick={() => setDraft(empty)} disabled={busy}>New</Button>
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle>Rules</CardTitle>
            <CardDescription>{filtered.length} of {items.length} rules. Click a rule to load its steps.</CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={() => void load()} disabled={listLoading}>
            <RefreshCw className={`size-4 ${listLoading ? 'animate-spin' : ''}`} />Refresh
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 size-4 text-slate-400" />
            <Input placeholder="Search rules" className="pl-8" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          {error ? <p className="text-xs text-rose-600">{error}</p> : null}
          {listLoading ? (
            <div className="space-y-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-16 w-full rounded-lg" />)}</div>
          ) : !filtered.length ? (
            <p className="text-sm text-slate-500">{items.length ? 'No rules match the search.' : 'No rules yet — create one on the left.'}</p>
          ) : (
            <div className="space-y-2">
              {filtered.map((item) => {
                const active = draft.id === item.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`w-full rounded-lg border p-3 text-left transition hover:bg-slate-50 ${active ? 'border-indigo-400 ring-1 ring-indigo-200' : 'border-slate-200'}`}
                    onClick={() => setDraft({ id: item.id, name: item.name, trigger: (item.trigger as Trigger) || 'Message Received', channel: item.channel || '', channelType: item.channelType || '', keyword: item.keyword || '', replyText: item.replyText || '', templateName: item.templateName || '', languageCode: item.languageCode || '', tag: item.tag || '', enabled: item.enabled !== false, steps: stepsOf(item) })}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="min-w-0 truncate font-medium text-slate-900">{item.name}</p>
                      <div className="flex items-center gap-2">
                        <Badge variant="outline">{item.trigger}</Badge>
                        <Badge variant={item.enabled === false ? 'secondary' : 'default'}>{item.enabled === false ? 'Disabled' : 'Enabled'}</Badge>
                      </div>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">{[item.keyword && `keyword: ${item.keyword}`, item.tag && `tag: ${item.tag}`].filter(Boolean).join(' · ') || 'No internal actions configured'}</p>
                    {(item.steps ?? []).length ? (
                      <p className="mt-1 text-xs text-slate-400">{(item.steps ?? []).map(summarizeStep).join(' → ')}</p>
                    ) : (
                      <p className="mt-1 text-xs text-slate-400">{[item.replyText && 'reply', item.templateName && `template: ${item.templateName}`].filter(Boolean).join(' · ') || 'No reply steps'}</p>
                    )}
                  </button>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}