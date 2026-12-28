'use client'

import { useCallback, useEffect, useMemo, useState, useTransition } from 'react'
import { PackageSearch, RefreshCw, Save } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { metaApi } from '@/lib/meta/client'
import type { CatalogProduct } from '@/lib/types'

const PAGE_SIZE = 25

type ProductForm = { product_id: string; name: string; title: string; description: string; price: string; currency: string; image_url: string; in_stock: boolean }

function err(error: unknown) { return error instanceof Error ? error.message : 'Request failed' }

function inStock(product: CatalogProduct): boolean {
  return product.in_stock === true || product.in_stock === 1
}

/** P-G catalog parity surface: product list (search/pagination), save product,
 * inventory toggle + price update. Backed by workshop.api.meta_catalog.* via
 * same-origin BFF routes. */
export function CatalogManager({ company }: { company: string }) {
  const [rows, setRows] = useState<CatalogProduct[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, startBusy] = useTransition()
  const [form, setForm] = useState<ProductForm>({ product_id: '', name: '', title: '', description: '', price: '', currency: 'BDT', image_url: '', in_stock: true })
  const [prices, setPrices] = useState<Record<string, string>>({})

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await metaApi.catalogProducts({
        company: company || undefined,
        page,
        page_size: PAGE_SIZE,
        search: search || undefined,
      })
      setRows(res?.data ?? [])
      setTotal(res?.meta?.total ?? 0)
    } catch (e) {
      setError(err(e))
      setRows([])
      setTotal(0)
    } finally {
      setLoading(false)
    }
  }, [company, page, search])

  // Debounce search input into the applied search term.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput.trim())
      setPage(1)
    }, 300)
    return () => window.clearTimeout(timer)
  }, [searchInput])

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void load() }, [load])

  const pageCount = useMemo(() => Math.max(1, Math.ceil(total / PAGE_SIZE)), [total])

  function run(fn: () => Promise<void>) {
    startBusy(async () => { setError(null); setNotice(null); try { await fn() } catch (e) { setError(err(e)) } })
  }

  function saveProduct() {
    run(async () => {
      await metaApi.saveProduct({
        company: company || undefined,
        product_id: form.product_id || undefined,
        name: form.name.trim(),
        title: form.title || undefined,
        description: form.description || undefined,
        price: form.price || undefined,
        currency: form.currency || undefined,
        image_url: form.image_url || undefined,
        in_stock: form.in_stock,
      })
      setNotice(form.product_id ? 'Product updated.' : 'Product saved.')
      setForm({ product_id: '', name: '', title: '', description: '', price: '', currency: 'BDT', image_url: '', in_stock: true })
      await load()
    })
  }

  function toggleStock(product: CatalogProduct) {
    run(async () => {
      await metaApi.updateInventory({ company: company || undefined, product_id: product.product_id, in_stock: !inStock(product) })
      setNotice(inStock(product) ? 'Product marked out of stock.' : 'Product marked in stock.')
      await load()
    })
  }

  function savePrice(product: CatalogProduct) {
    const raw = prices[product.product_id || '']
    run(async () => {
      await metaApi.updateInventory({ company: company || undefined, product_id: product.product_id, in_stock: inStock(product), price: raw })
      setNotice('Price updated.')
      setPrices((current) => { const next = { ...current }; delete next[product.product_id || '']; return next })
      await load()
    })
  }

  function editProduct(product: CatalogProduct) {
    setForm({
      product_id: product.product_id || '',
      name: product.name || '',
      title: product.title || '',
      description: product.description || '',
      price: product.price === null || product.price === undefined ? '' : String(product.price),
      currency: product.currency || 'BDT',
      image_url: product.image_url || '',
      in_stock: inStock(product),
    })
  }

  return (
    <div className="space-y-4">
      {error ? <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div> : null}
      {notice ? <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{notice}</div> : null}

      <Card>
        <CardHeader>
          <CardTitle>Catalog products</CardTitle>
          <CardDescription>Product management via the Meta catalog contract: search, edit, stock and price controls.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-end gap-2">
            <div className="min-w-48 flex-1 space-y-1">
              <Label htmlFor="catalog-search" className="text-xs text-slate-500">Search</Label>
              <Input id="catalog-search" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} placeholder="Product name or ID" />
            </div>
            <Button variant="outline" onClick={() => void load()} disabled={loading || busy}><RefreshCw className={loading ? 'size-4 animate-spin' : 'size-4'} />Refresh</Button>
          </div>

          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-left text-slate-500">
                  <th className="px-3 py-2 font-medium">Product</th>
                  <th className="px-3 py-2 font-medium">Price</th>
                  <th className="px-3 py-2 font-medium">Stock</th>
                  <th className="px-3 py-2 font-medium">Status</th>
                  <th className="px-3 py-2 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.length ? rows.map((product) => {
                  const key = product.product_id || product.name || ''
                  return (
                    <tr key={key} className="border-b border-slate-100 align-top">
                      <td className="px-3 py-2">
                        <p className="font-medium text-slate-900">{product.name || product.title || '—'}</p>
                        <p className="font-mono text-xs text-slate-400">{product.product_id || '—'}</p>
                        {product.title && product.name ? <p className="text-xs text-slate-500">{product.title}</p> : null}
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex items-center gap-1">
                          <Input
                            className="h-8 w-28 text-sm"
                            value={prices[key] ?? ''}
                            placeholder={product.price === null || product.price === undefined ? '—' : String(product.price)}
                            onChange={(e) => setPrices((current) => ({ ...current, [key]: e.target.value }))}
                          />
                          <Button size="sm" variant="outline" disabled={!prices[key]?.trim() || busy} onClick={() => savePrice(product)} aria-label={`Save price for ${product.name || key}`}><Save className="size-3.5" /></Button>
                        </div>
                      </td>
                      <td className="px-3 py-2">
                        <Badge variant={inStock(product) ? 'secondary' : 'outline'} className={inStock(product) ? 'bg-emerald-50 text-emerald-700' : ''}>
                          {inStock(product) ? 'In stock' : 'Out of stock'}
                        </Badge>
                      </td>
                      <td className="px-3 py-2"><Badge variant="outline">{product.status || '—'}</Badge></td>
                      <td className="px-3 py-2">
                        <div className="flex flex-wrap gap-1">
                          <Button size="sm" variant="outline" onClick={() => editProduct(product)}>Edit</Button>
                          <Button size="sm" variant="outline" disabled={busy || !product.product_id} onClick={() => toggleStock(product)}>{inStock(product) ? 'Mark out of stock' : 'Mark in stock'}</Button>
                        </div>
                      </td>
                    </tr>
                  )
                }) : (
                  <tr><td className="px-3 py-6 text-slate-500" colSpan={5}>{loading ? 'Loading products…' : 'No products found.'}</td></tr>
                )}
              </tbody>
            </table>
          </div>

          {total > PAGE_SIZE ? (
            <div className="flex items-center justify-between gap-2 text-sm text-slate-500">
              <span>Page {page} of {pageCount} ({total} products)</span>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" disabled={page <= 1 || loading} onClick={() => setPage((p) => Math.max(1, p - 1))}>Previous</Button>
                <Button size="sm" variant="outline" disabled={page >= pageCount || loading} onClick={() => setPage((p) => Math.min(pageCount, p + 1))}>Next</Button>
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{form.product_id ? 'Edit product' : 'Create product'}</CardTitle>
          <CardDescription>Writes go through the audited Meta catalog contract; stock and price updates use the inventory endpoint.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="product-name">Name</Label>
            <Input id="product-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Product name" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="product-title">Title</Label>
            <Input id="product-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Display title" />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="product-description">Description</Label>
            <Input id="product-description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Short description" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="product-price">Price (minor unit)</Label>
            <Input id="product-price" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} placeholder="e.g. 150000" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="product-currency">Currency</Label>
            <Input id="product-currency" value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })} placeholder="BDT" />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="product-image">Image URL</Label>
            <Input id="product-image" value={form.image_url} onChange={(e) => setForm({ ...form, image_url: e.target.value })} placeholder="https://…" />
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" checked={form.in_stock} onChange={(e) => setForm({ ...form, in_stock: e.target.checked })} />
            In stock
          </label>
          <div className="flex items-end gap-2">
            <Button onClick={saveProduct} disabled={busy || !form.name.trim()}><PackageSearch className="size-4" />{form.product_id ? 'Save product' : 'Create product'}</Button>
            {form.product_id ? (
              <Button variant="outline" onClick={() => setForm({ product_id: '', name: '', title: '', description: '', price: '', currency: 'BDT', image_url: '', in_stock: true })}>New product</Button>
            ) : null}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}