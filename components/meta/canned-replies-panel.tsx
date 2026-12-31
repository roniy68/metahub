'use client'

import { useCallback, useEffect, useMemo, useState, useTransition } from 'react'
import { Pencil, Plus, RefreshCw, Trash2, Zap } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { metaApi } from '@/lib/meta/client'
import { getApiErrorMessage } from '@/lib/api/client'
import type { MetaCannedReply } from '@/lib/types'

const PAGE_SIZE = 100

type ReplyForm = { id: string; title: string; message: string; language: string }

const EMPTY_FORM: ReplyForm = { id: '', title: '', message: '', language: 'en_US' }

/**
 * ManyChat-style "saved replies" management surface: list, create, edit and
 * delete the company's canned replies. Backed by workshop.api.meta_inbox.*
 * via the same-origin /api/meta/canned-replies BFF route. Deletion and
 * editing are gated by the `canManage` prop; Frappe RBAC remains the final
 * boundary (backend `_require_activity` rejects callers without access).
 */
export function CannedRepliesPanel({ company, canManage }: { company: string; canManage: boolean }) {
  const [rows, setRows] = useState<MetaCannedReply[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [form, setForm] = useState<ReplyForm>(EMPTY_FORM)
  const [editing, setEditing] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [, startBusy] = useTransition()

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await metaApi.cannedReplies({ company: company || undefined, page: 1, page_size: PAGE_SIZE })
      setRows(res)
    } catch (e) {
      setError(getApiErrorMessage(e))
      setRows([])
    } finally {
      setLoading(false)
    }
  }, [company])

  // Defer the initial load out of the effect body (lint: set-state-in-effect).
  useEffect(() => {
    const timer = setTimeout(() => void load(), 0)
    return () => clearTimeout(timer)
  }, [load])

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    if (!term) return rows
    return rows.filter((r) => `${r.title ?? ''} ${r.message ?? r.body ?? ''}`.toLowerCase().includes(term))
  }, [rows, search])

  function startCreate() {
    setForm(EMPTY_FORM)
    setEditing(true)
    setFormError(null)
  }

  function startEdit(reply: MetaCannedReply) {
    setForm({ id: reply.id ?? reply.name ?? '', title: reply.title ?? '', message: reply.message ?? reply.body ?? '', language: reply.language ?? 'en_US' })
    setEditing(true)
    setFormError(null)
  }

  function cancelEdit() {
    setForm(EMPTY_FORM)
    setEditing(false)
    setFormError(null)
  }

  function save() {
    setFormError(null)
    if (!form.title.trim() || !form.message.trim()) {
      setFormError('A title and a message body are required.')
      return
    }
    startBusy(async () => {
      try {
        await metaApi.saveCannedReply({ title: form.title.trim(), message: form.message, company, language: form.language.trim() || 'en_US', ...(form.id ? { id: form.id } : {}) })
        cancelEdit()
        await load()
      } catch (e) {
        setFormError(getApiErrorMessage(e))
      }
    })
  }

  function remove(reply: MetaCannedReply) {
    const id = reply.id ?? reply.name
    if (!id) return
    if (!window.confirm(`Delete canned reply "${reply.title || id}"?`)) return
    startBusy(async () => {
      try {
        await metaApi.deleteCannedReply({ id, company })
        await load()
      } catch (e) {
        setError(getApiErrorMessage(e))
      }
    })
  }

  return (
    <div className="space-y-4">
      {error ? <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-700">{error}</div> : null}

      {canManage ? (
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="text-base">{editing ? (form.id ? 'Edit canned reply' : 'New canned reply') : 'Canned replies'}</CardTitle>
              {!editing ? (
                <Button size="sm" variant="outline" onClick={startCreate}>
                  <Plus className="size-4" /> New reply
                </Button>
              ) : null}
            </div>
            <CardDescription>Quick replies agents can drop into any chat from the inbox composer. Scoped to {company || 'the current company'}.</CardDescription>
          </CardHeader>
          {editing ? (
            <CardContent className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-[1fr_10rem]">
                <div className="space-y-1">
                  <Label htmlFor="canned-title">Title</Label>
                  <Input id="canned-title" value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} placeholder="e.g. Greeting" maxLength={140} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="canned-lang">Language</Label>
                  <Input id="canned-lang" value={form.language} onChange={(e) => setForm((f) => ({ ...f, language: e.target.value }))} placeholder="en_US" />
                </div>
              </div>
              <div className="space-y-1">
                <Label htmlFor="canned-body">Message</Label>
                <Textarea id="canned-body" value={form.message} onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))} placeholder="Reply text agents will insert…" rows={4} maxLength={4000} />
              </div>
              {formError ? <p className="text-sm text-rose-600">{formError}</p> : null}
              <div className="flex gap-2">
                <Button size="sm" onClick={save}>Save</Button>
                <Button size="sm" variant="outline" onClick={cancelEdit}>Cancel</Button>
              </div>
            </CardContent>
          ) : null}
        </Card>
      ) : null}

      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <Zap className="size-4 text-indigo-500" /> Saved replies
              <Badge variant="secondary">{filtered.length}</Badge>
            </CardTitle>
            <div className="flex items-center gap-2">
              <Input className="h-8 w-44 text-xs" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search replies…" aria-label="Search canned replies" />
              <Button size="sm" variant="ghost" onClick={() => void load()} aria-label="Refresh canned replies">
                <RefreshCw className={`size-4 ${loading ? 'animate-spin' : ''}`} />
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="py-6 text-center text-sm text-slate-500">Loading canned replies…</p>
          ) : filtered.length ? (
            <ul className="divide-y divide-slate-100">
              {filtered.map((reply) => (
                <li key={reply.id ?? reply.name} className="flex items-start gap-3 py-2.5">
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900">{reply.title || reply.id || reply.name}</span>
                      {reply.language ? <Badge variant="outline" className="text-[10px]">{reply.language}</Badge> : null}
                    </span>
                    <span className="mt-0.5 line-clamp-2 whitespace-pre-wrap text-xs text-slate-500">{reply.message ?? reply.body}</span>
                  </span>
                  {canManage ? (
                    <span className="flex shrink-0 gap-1">
                      <Button size="sm" variant="ghost" className="size-8 p-0" onClick={() => startEdit(reply)} aria-label="Edit reply">
                        <Pencil className="size-3.5" />
                      </Button>
                      <Button size="sm" variant="ghost" className="size-8 p-0 text-rose-600 hover:text-rose-700" onClick={() => remove(reply)} aria-label="Delete reply">
                        <Trash2 className="size-3.5" />
                      </Button>
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : (
            <div className="flex flex-col items-center gap-2 py-8 text-center">
              <Zap className="size-8 text-slate-300" />
              <p className="text-sm text-slate-500">{search ? 'No replies match the search.' : 'No canned replies yet.'}</p>
              {canManage && !search ? (
                <Button size="sm" variant="outline" onClick={startCreate}>
                  <Plus className="size-4" /> Create the first reply
                </Button>
              ) : null}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}