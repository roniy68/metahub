'use client'

import { useCallback, useEffect, useState } from 'react'
import { Radio, RefreshCw } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { getApiErrorMessage } from '@/lib/api/client'
import { metaApi } from '@/lib/meta/client'
import type { MetaAutomationRule } from '@/lib/types'

type Draft = { id?: string; name: string; trigger: 'Message Received' | 'Lead Received' | 'Comment Received'; channel: string; channelType: string; keyword: string; replyText: string; templateName: string; tag: string; enabled: boolean }
const empty: Draft = { name: '', trigger: 'Message Received', channel: '', channelType: '', keyword: '', replyText: '', templateName: '', tag: '', enabled: true }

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

  async function save() {
    try {
      await metaApi.saveAutomation(draft as unknown as Record<string, unknown>)
      setStatus('Automation rule saved. Enabled rules with a channel and reply/template will send automatically on inbound events.')
      setDraft(empty); await load()
    } catch (err) { setStatus(getApiErrorMessage(err)) }
  }

  return (
    <div className="grid gap-4 xl:grid-cols-[420px_minmax(0,1fr)]">
      <Card>
        <CardHeader><CardTitle>Automation rule</CardTitle><CardDescription>On inbound message/comment, enabled rules tag conversations and can send a real reply or WhatsApp template back through a connected channel.</CardDescription></CardHeader>
        <CardContent className="space-y-3">
          <Input placeholder="Rule name" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
          <select className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm" value={draft.trigger} onChange={(e) => setDraft({ ...draft, trigger: e.target.value as Draft['trigger'] })}>
            <option>Message Received</option><option>Lead Received</option><option>Comment Received</option>
          </select>
          <Input placeholder="Channel ID (CW Meta Channel) — required for external replies" value={draft.channel} onChange={(e) => setDraft({ ...draft, channel: e.target.value })} />
          <Input placeholder="Channel type (optional)" value={draft.channelType} onChange={(e) => setDraft({ ...draft, channelType: e.target.value })} />
          <Input placeholder="Keyword contains (optional)" value={draft.keyword} onChange={(e) => setDraft({ ...draft, keyword: e.target.value })} />
          <Input placeholder="Reply text (optional)" value={draft.replyText} onChange={(e) => setDraft({ ...draft, replyText: e.target.value })} />
          <Input placeholder="Template name (optional)" list="meta-template-names" value={draft.templateName} onChange={(e) => setDraft({ ...draft, templateName: e.target.value })} />
          <datalist id="meta-template-names">{templateNames.map((name) => <option key={name} value={name} />)}</datalist>
          <Input placeholder="Tag to apply (optional)" value={draft.tag} onChange={(e) => setDraft({ ...draft, tag: e.target.value })} />
          <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={draft.enabled} onChange={(e) => setDraft({ ...draft, enabled: e.target.checked })} />Enabled</label>
          <div className="flex gap-2"><Button onClick={() => void save()} disabled={!draft.name.trim()}><Radio className="size-4" />Save rule</Button><Button variant="outline" onClick={() => setDraft(empty)}>New</Button></div>
          {status ? <p className="text-xs text-slate-500">{status}</p> : null}
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-3"><div><CardTitle>Rules</CardTitle><CardDescription>Configured automations for connected Meta channels.</CardDescription></div><Button variant="outline" size="sm" onClick={() => void load()} disabled={loading}><RefreshCw className="size-4" />Refresh</Button></CardHeader>
        <CardContent className="space-y-3">
          {!items.length ? <p className="text-sm text-slate-500">No rules yet.</p> : items.map((item) => (
            <button key={item.id} className="w-full rounded-lg border border-slate-200 p-3 text-left hover:bg-slate-50" onClick={() => setDraft({ id: item.id, name: item.name, trigger: (item.trigger as Draft['trigger']) || 'Message Received', channel: item.channel || '', channelType: item.channelType || '', keyword: item.keyword || '', replyText: item.replyText || '', templateName: item.templateName || '', tag: item.tag || '', enabled: item.enabled !== false })}>
              <div className="flex items-center justify-between gap-2"><p className="font-medium text-slate-900">{item.name}</p><div className="flex gap-2"><Badge variant="outline">{item.trigger}</Badge><Badge variant={item.enabled === false ? 'secondary' : 'default'}>{item.enabled === false ? 'Disabled' : 'Enabled'}</Badge></div></div>
              <p className="mt-1 text-xs text-slate-500">{[item.keyword && `keyword: ${item.keyword}`, item.replyText && 'reply', item.templateName && `template: ${item.templateName}`, item.tag && `tag: ${item.tag}`].filter(Boolean).join(' · ') || 'No actions configured'}</p>
            </button>
          ))}
        </CardContent>
      </Card>
    </div>
  )
}
