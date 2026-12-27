'use client'

import { useCallback, useEffect, useState } from 'react'
import { Phone, RefreshCcw, Save } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { CallDialog } from '@/components/meta/call-dialog'
import { getApiErrorMessage } from '@/lib/api/client'
import { metaApi } from '@/lib/meta/client'
import { useSessionUser } from '@/components/auth/session-provider'
import type { MetaContact } from '@/lib/types'

export function ContactsClient() {
  const user = useSessionUser()
  const canManage = !!user && (user.isAdministrator || user.isWorkshopAdmin || user.roles.includes('Meta Manager'))
  const [rows, setRows] = useState<MetaContact[]>([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState<Partial<MetaContact>>({})
  const [tagsInput, setTagsInput] = useState('')
  /** Contact whose click-to-call dialog is open. */
  const [callTarget, setCallTarget] = useState<MetaContact | null>(null)
  /** Bumped on every open so the dialog remounts with a fresh form. */
  const [callEpoch, setCallEpoch] = useState(0)

  const load = useCallback(async (term: string) => {
    setLoading(true)
    setError('')
    try {
      const res = await metaApi.inboxContacts({ page: 1, page_size: 50, search: term || undefined })
      setRows(res.data ?? [])
    } catch (err) { setError(getApiErrorMessage(err)) } finally { setLoading(false) }
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => { void load(search) }, 300)
    return () => clearTimeout(timer)
  }, [load, search])

  async function save() {
    if (!editing.channel || !editing.externalUserId) return setError('Channel and external user ID are required.')
    setLoading(true)
    try {
      const saved = await metaApi.saveContact(editing as Record<string, unknown>)
      const tags = tagsInput.split(',').map((t) => t.trim()).filter(Boolean)
      if (saved?.id && tags.length) await metaApi.setContactTags({ contact: saved.id, tags })
      setEditing({}); setTagsInput('')
      await load(search)
    } catch (err) { setError(getApiErrorMessage(err)) } finally { setLoading(false) }
  }

  function pickContact(row: MetaContact) {
    setEditing(row)
    setTagsInput((row.tags ?? []).join(', '))
  }

  return (
    <div className="grid gap-4 xl:grid-cols-[360px_minmax(0,1fr)]">
      {canManage ? (
        <Card>
          <CardHeader><CardTitle>Save contact</CardTitle><CardDescription>Create or update a contact in the unified inbox.</CardDescription></CardHeader>
          <CardContent className="space-y-3">
            <Input placeholder="Channel ID" value={editing.channel ?? ''} onChange={(e) => setEditing((s) => ({ ...s, channel: e.target.value }))} />
            <Input placeholder="External user ID" value={editing.externalUserId ?? ''} onChange={(e) => setEditing((s) => ({ ...s, externalUserId: e.target.value }))} />
            <Input placeholder="Display name" value={editing.displayName ?? ''} onChange={(e) => setEditing((s) => ({ ...s, displayName: e.target.value }))} />
            <Input placeholder="Phone" value={editing.phone ?? ''} onChange={(e) => setEditing((s) => ({ ...s, phone: e.target.value }))} />
            <Input placeholder="Email" value={editing.email ?? ''} onChange={(e) => setEditing((s) => ({ ...s, email: e.target.value }))} />
            <Input placeholder="Tags (comma-separated)" value={tagsInput} onChange={(e) => setTagsInput(e.target.value)} />
            <Button onClick={() => void save()} disabled={loading}><Save className="size-4" />Save contact</Button>
            {error ? <p className="text-sm text-rose-600">{error}</p> : null}
          </CardContent>
        </Card>
      ) : null}
      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-3">
          <div><CardTitle>Contacts</CardTitle><CardDescription>People seen by connected Meta channels.</CardDescription></div>
          <Button variant="outline" size="icon" onClick={() => void load(search)} disabled={loading}><RefreshCcw className="size-4" /></Button>
        </CardHeader>
        <CardContent className="space-y-3">
          <Input placeholder="Search contacts..." value={search} onChange={(e) => setSearch(e.target.value)} />
          <div className="overflow-auto rounded-lg border border-slate-200">
            <Table>
              <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Channel</TableHead><TableHead>Phone</TableHead><TableHead>Tags</TableHead><TableHead>Last seen</TableHead><TableHead><span className="sr-only">Call</span></TableHead></TableRow></TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.id} className="cursor-pointer" onClick={() => pickContact(row)}>
                    <TableCell className="font-medium">{row.displayName || row.externalUserId || row.contactKey}</TableCell>
                    <TableCell>{row.channel}</TableCell>
                    <TableCell>{row.phone || row.email || '—'}</TableCell>
                    <TableCell>{row.tags?.join(', ') || '—'}</TableCell>
                    <TableCell>{row.lastSeenAt || '—'}</TableCell>
                    <TableCell>
                      {row.phone ? (
                        <Button
                          variant="outline"
                          size="icon-sm"
                          aria-label={`Call ${row.displayName || row.externalUserId || row.contactKey}`}
                          onClick={(event) => { event.stopPropagation(); setCallTarget(row); setCallEpoch((e) => e + 1) }}
                        >
                          <Phone className="size-3.5" />
                        </Button>
                      ) : null}
                    </TableCell>
                  </TableRow>
                ))}
                {!rows.length ? <TableRow><TableCell colSpan={6} className="text-slate-500">{loading ? 'Loading...' : 'No contacts found.'}</TableCell></TableRow> : null}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
      <CallDialog
        key={callEpoch}
        open={!!callTarget}
        onOpenChange={(open) => { if (!open) setCallTarget(null) }}
        phone={callTarget?.phone}
        label={callTarget?.displayName || callTarget?.externalUserId || null}
      />
    </div>
  )
}
