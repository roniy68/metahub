'use client'

import { apiRequest, buildQuery } from '@/lib/api/client'
import type { MetaCompanyUser, MetaConnectStart, MetaConversationThread, MetaIntegrationStatus, MetaInteraction, MetaLeadEvent, MetaLoadAll } from '@/lib/types'

type Query = Record<string, string | number | boolean | null | undefined>
type Body = Record<string, unknown>

function get<T>(path: string, params?: Query): Promise<T> {
  return apiRequest<T>(`${path}${params ? buildQuery(params) : ''}`)
}

function post<T>(path: string, body: Body): Promise<T> {
  return apiRequest<T>(path, { method: 'POST', body })
}

export type MetaAssetOption = { id: string; name?: string; type?: string }
export type MetaCatalogProduct = { id?: string; retailer_id?: string; name?: string; price?: string | number }
export type MetaInsight = Record<string, unknown>

export const metaApi = {
  status: (company?: string) => get<MetaIntegrationStatus>('/api/meta/status', { company }),
  saveConnection: (data: Body) => post<unknown>('/api/meta/connection', data),
  saveAppProfile: (data: Body) => post<unknown>('/api/meta/app-profile', data),
  oauthStart: (data: Body) => post<{ url?: string }>('/api/meta/oauth/start', data),
  connectStart: (data: Body) => post<MetaConnectStart>('/api/meta/connect/start', data),
  loadAll: (params: Query) => get<MetaLoadAll>('/api/meta/load-all', params),
  ensureWebhookToken: (data: Body) => post<{ callbackUrl?: string; verifyToken?: string }>('/api/meta/webhook-token', data),
  availableAssets: (company?: string, connection?: string) => get<{ assets?: MetaAssetOption[] }>('/api/meta/assets/available', { company, connection }),
  importAssets: (data: Body) => post<unknown>('/api/meta/assets/import', data),
  syncAssets: (data: Body) => post<unknown>('/api/meta/assets/sync', data),
  subscribeChannel: (data: Body) => post<unknown>('/api/meta/assets/subscribe', data),
  leads: (params: Query) => get<{ data?: MetaLeadEvent[] }>('/api/meta/leads', params),
  assignLead: (data: Body) => post<unknown>('/api/meta/leads/assign', data),
  createLead: (data: Body) => post<unknown>('/api/meta/leads/create', data),
  interactions: (params: Query) => get<{ data?: MetaInteraction[] }>('/api/meta/interactions', params),
  threads: (params: Query) => get<{ data?: MetaConversationThread[] }>('/api/meta/threads', params),
  companyUsers: (params: Query) => get<{ data?: MetaCompanyUser[] }>('/api/meta/users', params),
  assignConversation: (data: Body) => post<unknown>('/api/meta/conversations/assign', data),
  sendMessage: (data: Body) => post<unknown>('/api/meta/messages/send', data),
  sendTemplate: (data: Body) => post<unknown>('/api/meta/messages/template', data),
  replyComment: (data: Body) => post<unknown>('/api/meta/comments/reply', data),
  syncHistory: (data: Body) => post<{ imported?: number }>('/api/meta/history/sync', data),
  assetObjects: (params: Query) => get<{ data?: MetaCatalogProduct[] }>('/api/meta/objects', params),
  insights: (params: Query) => get<{ data?: MetaInsight[] }>('/api/meta/insights', params),
  updateAdObject: (data: Body) => post<unknown>('/api/meta/ads/update', data),
  saveCatalogProduct: (data: Body) => post<unknown>('/api/meta/catalog/save', data),
  publishPost: (data: Body) => post<unknown>('/api/meta/publish', data),
}
