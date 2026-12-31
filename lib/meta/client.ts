'use client'

import { apiRequest, buildQuery } from '@/lib/api/client'
import type {
  AdsCampaign,
  ApiListResponse,
  CatalogProduct,
  MetaDiscoverResult,
  MetaInspectTokenResult,
  MetaSystemUserAutomationResult,
  GoliveStatus,
  GoliveSubscriptions,
  GoliveSystemUserResult,
  GoliveTemplates,
  GoliveVerifyResult,
  GoliveWebhookResult,
  GoliveWhatsappNumbers,
  MetaAISettings,
  MetaAITestResult,
  MetaAutomationRule,
  MetaBillingSaveResult,
  MetaBillingStatus,
  MetaBroadcast,
  MetaCannedReply,
  MetaCallInitiateResult,
  MetaCallNoteList,
  MetaCallRow,
  MetaChannel,
  MetaCompanyUser,
  MetaConnectStart,
  MetaContact,
  MetaContactConvertResult,
  MetaContactDetail,
  MetaEmbeddedConfig,
  MetaEmbeddedExchangeResult,
  MetaConversation,
  MetaConversationThread,
  MetaDeliveryStats,
  MetaIntegrationStatus,
  MetaInstagramAccountsResponse,
  MetaInstagramMedia,
  MetaInteraction,
  MetaLeadAnalytics,
  MetaLeadEvent,
  MetaManualAssetResult,
  MetaLoadAll,
  MetaPageFollowers,
  MetaMessage,
  MetaNotificationList,
  MetaTeamAnalytics,
  MetaTemplateSummary,
  MetaVerifyReport,
  MetaWhatsAppOnboarding,
  MetaWebhookEvent,
  TelephonyCallRecord,
  TelephonyConfigurationStatus,
  TelephonyHistoryResult,
  TelephonySettingsDetail,
} from '@/lib/types'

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
export type MetaMediaPayload = { content_type?: string | null; data_base64?: string | null; size?: number | null }

/** The backend may return canned replies as a bare array or wrapped in `data`. */
function asRows<T>(payload: T[] | { data?: T[] } | null | undefined): T[] {
  if (Array.isArray(payload)) return payload
  return payload?.data ?? []
}

export const metaApi = {
  status: (company?: string) => get<MetaIntegrationStatus>('/api/meta/status', { company }),
  saveConnection: (data: Body) => post<unknown>('/api/meta/connection', data),
  saveAppProfile: (data: Body) => post<unknown>('/api/meta/app-profile', data),
  oauthStart: (data: Body) => post<{ url?: string }>('/api/meta/oauth/start', data),
  connectStart: (data: Body) => post<MetaConnectStart>('/api/meta/connect/start', data),
  loadAll: (params: Query) => get<MetaLoadAll>('/api/meta/load-all', params),
  ensureWebhookToken: (data: Body) => post<{ callbackUrl?: string; verifyToken?: string }>('/api/meta/webhook-token', data),
  verifyAppSetup: (data: Body) => post<MetaVerifyReport>('/api/meta/verify-setup', data),
  availableAssets: (company?: string, connection?: string) => get<{ assets?: MetaAssetOption[] }>('/api/meta/assets/available', { company, connection }),
  importAssets: (data: Body) => post<unknown>('/api/meta/assets/import', data),
  syncAssets: (data: Body) => post<unknown>('/api/meta/assets/sync', data),
  subscribeChannel: (data: Body) => post<unknown>('/api/meta/assets/subscribe', data),
  leads: (params: Query) => get<{ data?: MetaLeadEvent[] }>('/api/meta/leads', params),
  moveLeadStage: (data: Body) => post<unknown>('/api/meta/leads/stage', data),
  leadAnalytics: (params: Query) => get<MetaLeadAnalytics>('/api/meta/leads/analytics', params),
  assignLead: (data: Body) => post<unknown>('/api/meta/leads/assign', data),
  createLead: (data: Body) => post<unknown>('/api/meta/leads/create', data),
  interactions: (params: Query) => get<{ data?: MetaInteraction[]; total?: number }>('/api/meta/interactions', params),
  threads: (params: Query) => get<{ data?: MetaConversationThread[] }>('/api/meta/threads', params),
  companyUsers: (params: Query) => get<{ data?: MetaCompanyUser[] }>('/api/meta/users', params),
  assignConversation: (data: Body) => post<unknown>('/api/meta/conversations/assign', data),
  pinConversation: (data: Body) => post<{ conversationId: string; pinned: number }>('/api/meta/conversations/pin', data),
  sendMessage: (data: Body) => post<unknown>('/api/meta/messages/send', data),
  sendTemplate: (data: Body) => post<unknown>('/api/meta/messages/template', data),
  replyComment: (data: Body) => post<unknown>('/api/meta/comments/reply', data),
  syncHistory: (data: Body) => post<{ imported?: number }>('/api/meta/history/sync', data),
  feedAction: (data: Body) => post<unknown>('/api/meta/feed-action', data),
  pageFollowers: (params?: Query) => get<MetaPageFollowers>('/api/meta/followers', params),
  instagramAccounts: (params?: Query) => get<MetaInstagramAccountsResponse>('/api/meta/instagram', params),
  instagramMedia: (params: Query) => get<{ data?: MetaInstagramMedia[] }>('/api/meta/objects', params),
  assetObjects: (params: Query) => get<{ data?: MetaCatalogProduct[] }>('/api/meta/objects', params),
  insights: (params: Query) => get<{ data?: MetaInsight[] }>('/api/meta/insights', params),
  updateAdObject: (data: Body) => post<unknown>('/api/meta/ads/update', data),
  saveCatalogProduct: (data: Body) => post<unknown>('/api/meta/catalog/save', data),
  publishPost: (data: Body) => post<unknown>('/api/meta/publish', data),

  inboxContacts: (params: Query) => get<ApiListResponse<MetaContact>>('/api/meta/inbox/contacts', params),
  saveContact: (data: Body) => post<MetaContact>('/api/meta/inbox/contacts/save', data),
  setContactTags: (data: Body) => post<{ id: string; tags: string[] }>('/api/meta/inbox/contacts/tags', data),
  contactDetail: (contact: string) => get<MetaContactDetail>('/api/meta/inbox/contacts/detail', { contact }),
  convertContactToLead: (contact: string) => post<MetaContactConvertResult>('/api/meta/inbox/contacts/convert', { contact }),
  inboxConversations: (params: Query) => get<ApiListResponse<MetaConversation>>('/api/meta/inbox/conversations', params),
  inboxConversation: (params: Query) => get<MetaConversation & { messages: ApiListResponse<MetaMessage> }>('/api/meta/inbox/conversations/detail', params),
  assignInboxConversation: (data: Body) => post<{ id: string; assignedTo?: string | null }>('/api/meta/inbox/conversations/assign', data),
  setConversationStatus: (data: Body) => post<{ id: string; status: string }>('/api/meta/inbox/conversations/status', data),
  sendInboxMessage: (data: Body) => post<{ sent: boolean; message: string; response?: unknown }>('/api/meta/inbox/messages/send', data),
  setAIHandoff: (data: Body) => post<unknown>('/api/meta/inbox/handoff', data),
  deliveryStats: (params?: Query) => get<MetaDeliveryStats>('/api/meta/inbox/delivery-stats', params),

  aiSettings: (company?: string) => get<MetaAISettings>('/api/meta/ai-settings', { company }),
  saveAISettings: (data: Body) => post<unknown>('/api/meta/ai-settings', data),
  testAISettings: (data: Body) => post<MetaAITestResult>('/api/meta/ai-settings/test', data),

  cannedReplies: async (params: Query) => asRows(await get<MetaCannedReply[] | { data?: MetaCannedReply[] }>('/api/meta/canned-replies', params)),
  saveCannedReply: (data: Body) => post<MetaCannedReply>('/api/meta/canned-replies', data),
  deleteCannedReply: (data: Body) => apiRequest<unknown>('/api/meta/canned-replies', { method: 'DELETE', body: data }),
  fetchMedia: (data: Body) => post<MetaMediaPayload>('/api/meta/media', data),

  createTemplate: (data: Body) => post<MetaTemplateSummary>('/api/meta/templates/create', data),
  onboarding: (params: Query) => get<MetaWhatsAppOnboarding>('/api/meta/onboarding', params),
  embeddedConfig: () => get<MetaEmbeddedConfig>('/api/meta/onboarding/embedded-config'),
  embeddedExchange: (data: Body) => post<MetaEmbeddedExchangeResult>('/api/meta/onboarding/embedded-exchange', data),

  listCalls: (params: Query) => get<ApiListResponse<MetaCallRow>>('/api/meta/calls', params),
  initiateCall: (data: Body) => post<MetaCallInitiateResult>('/api/meta/calls/initiate', data),
  callNotes: (params: Query) => get<MetaCallNoteList>('/api/meta/calls/notes', params),
  saveCallNote: (data: Body) => post<{ name?: string }>('/api/meta/calls/note-save', data),

  telephonyStatus: () => get<TelephonyConfigurationStatus>('/api/meta/telephony/status'),
  telephonySettings: () => get<TelephonySettingsDetail>('/api/meta/telephony/settings'),
  saveTelephonySettings: (data: Body) => post<unknown>('/api/meta/telephony/settings', data),
  originateCall: (data: Body) => post<TelephonyCallRecord>('/api/meta/telephony/originate', data),
  telephonyHistory: (params: Query) => get<TelephonyHistoryResult>('/api/meta/telephony/history', params),
  revokeTelephonyToken: () => post<{ revoked?: boolean }>('/api/meta/telephony/revoke-token', {}),

  notifications: (params: Query) => get<MetaNotificationList>('/api/meta/notifications', params),
  markNotificationRead: (data: Body) => post<unknown>('/api/meta/notifications/read', data),
  teamAnalytics: (params: Query) => get<MetaTeamAnalytics>('/api/meta/team-analytics', params),

  webhookEvents: (params: Query) => get<ApiListResponse<MetaWebhookEvent>>('/api/meta/events', params),
  retryWebhookEvent: (data: Body) => post<{ id: string; retried: boolean; accepted: number; status: string }>('/api/meta/events/retry', data),

  adsCampaigns: (params: Query) => get<ApiListResponse<AdsCampaign>>('/api/meta/ads/campaigns', params),
  saveCampaign: (data: Body) => post<{ campaign_id?: string; status?: string }>('/api/meta/ads/campaign-save', data),
  updateCampaignStatus: (data: Body) => post<{ ok?: boolean }>('/api/meta/ads/campaign-status', data),

  catalogProducts: (params: Query) => get<ApiListResponse<CatalogProduct>>('/api/meta/catalog/products', params),
  saveProduct: (data: Body) => post<{ product_id?: string; status?: string }>('/api/meta/catalog/product-save', data),
  updateInventory: (data: Body) => post<{ ok?: boolean }>('/api/meta/catalog/inventory', data),

  pushPublicKey: () => get<{ public_key?: string; enabled?: boolean }>('/api/meta/push/key'),
  pushSubscribe: (data: Body) => post<{ ok?: boolean }>('/api/meta/push/subscribe', data),
  pushUnsubscribe: (data: Body) => post<{ ok?: boolean }>('/api/meta/push/unsubscribe', data),

  billingStatus: (company?: string) => get<MetaBillingStatus>('/api/meta/billing', { company }),
  billingCheckout: (data: Body) => post<{ url?: string }>('/api/meta/billing/checkout', data),
  billingPortal: (data: Body) => post<{ url?: string }>('/api/meta/billing/portal', data),
  billingSaveSettings: (data: Body) => post<MetaBillingSaveResult>('/api/meta/billing/settings', data),

  goliveStatus: () => get<GoliveStatus>('/api/meta/golive'),
  goliveVerify: () => post<GoliveVerifyResult>('/api/meta/golive/verify', {}),
  goliveRegisterWebhook: (data: Body) => post<GoliveWebhookResult>('/api/meta/golive/webhooks', data),
  goliveSubscriptions: () => get<GoliveSubscriptions>('/api/meta/golive/webhooks'),
  goliveWhatsappNumbers: () => post<GoliveWhatsappNumbers>('/api/meta/golive/whatsapp-numbers', {}),
  goliveTemplates: () => post<GoliveTemplates>('/api/meta/golive/templates', {}),
  goliveSaveSystemUserToken: (data: Body) => post<GoliveSystemUserResult>('/api/meta/golive/system-user-token', data),

  setConfigurationMode: (data: Body) => post<{ ok?: number; company?: string; configurationMode?: string; label?: string }>('/api/meta/configuration-mode', data),
  inspectToken: (data: Body) => post<MetaInspectTokenResult>('/api/meta/token/inspect', data),
  discoverAssets: (data: Body) => post<MetaDiscoverResult>('/api/meta/assets/discover', data),
  registerManualAsset: (data: Body) => post<MetaManualAssetResult>('/api/meta/assets/register', data),
  systemUserAutomation: (data: Body) => post<MetaSystemUserAutomationResult>('/api/meta/system-user', data),
  saveChannel: (data: Body) => post<MetaChannel>('/api/meta/channels/save', data),

  automations: (params: Query) => get<ApiListResponse<MetaAutomationRule>>('/api/meta/automations', params),
  saveAutomation: (data: Body) => post<MetaAutomationRule>('/api/meta/automations/save', data),
  broadcasts: (params: Query) => get<ApiListResponse<MetaBroadcast>>('/api/meta/broadcasts', params),
  saveBroadcast: (data: Body) => post<MetaBroadcast>('/api/meta/broadcasts/save', data),
  dispatchBroadcast: (data: Body) => post<{ id: string; audienceCount: number; sentCount?: number; failedCount?: number; lastError?: string | null; delivery: string; note?: string; sample?: Array<Record<string, unknown>>; status?: string }>('/api/meta/broadcasts/dispatch', data),
}
