export type Role =
  | 'Admin'
  | 'Guard'
  | 'Job Creation'
  | 'CRE'
  | 'Service Advisor'
  | 'Service Engineer'
  | 'Technician'
  | 'QC'
  | 'Parts'
  | 'Procurement'
  | 'Accounts'
  | 'Meta Manager'
  | 'Meta Agent'
  | 'Meta Content'
  | 'Meta Analyst'
  | 'Telephony User'
  | 'Telephony Manager'

export type CWUserDto = {
  id: string
  fullName: string
  email: string
  mobile: string
  roleIds: string[]
  shopIds: string[]
  status: string
  createdAt: string
  updatedAt: string
}

export type AuthSessionDto = {
  ok?: boolean
  user: CWUserDto
  capabilities: string[]
  siteName?: string
}

export type SessionUser = {
  id: string
  name: string
  email: string
  roles: Role[]
  rawRoleIds: string[]
  capabilities: string[]
  shopIds: string[]
  siteName?: string
  isAdministrator: boolean
  isWorkshopAdmin: boolean
}

export type Session =
  | { status: 'authenticated'; user: SessionUser }
  | { status: 'anonymous'; user: null }

export type WorkshopNavigation = {
  companies: Array<{ id: string; name: string; currency?: string }>
  shops: Array<{
    id: string
    name: string
    companyId?: string
    type: string
    status: string
  }>
  companyIds: string[]
  shopIds: string[]
  capabilities: string[]
}

export type MetaCompany = { id: string; name: string; currency?: string }
export type MetaChannel = {
  id: string; name: string; company: string; connection?: string | null; branch?: string | null;
  type: string; externalId: string; externalName?: string | null; enabled: boolean; status: string;
  tokenConfigured?: boolean; tokenExpiresAt?: string | null; scopes?: string[]; pageId?: string | null;
  instagramAccountId?: string | null; whatsappBusinessAccountId?: string | null; phoneNumberId?: string | null;
  phoneNumber?: string | null; metaStatus?: string | null; qualityRating?: string | null; defaultAssignee?: string | null;
}
export type MetaConnection = { id: string; name: string; company: string; enabled: boolean; appConfigured?: boolean; appId?: string; loginConfigurationId?: string; embeddedConfigId?: string; graphApiVersion?: string; tokenConfigured?: boolean; systemTokenConfigured?: boolean; configurationMode?: string; status?: string; lastError?: string | null }

/** Canonical per-company configuration modes (ERP: crm_meta.CONFIGURATION_MODES). */
export type MetaConfigurationModeId = 'app_credentials' | 'system_user_token' | 'manual_assets'
export type MetaConfigurationModeOption = { id: string; label: string }
export type MetaInspectTokenResult = {
  valid?: boolean
  scopes?: string[]
  granularScopes?: string[]
  appId?: string | null
  expiresAt?: string | number | null
  neverExpires?: boolean
  userId?: string | null
  name?: string | null
  tokenType?: string | null
  error?: string | null
  inspectedWithoutAppCredentials?: boolean
}
export type MetaDiscoveredAsset = { id: string; name?: string; type?: string; accessConfigured?: boolean; [key: string]: unknown }
export type MetaDiscoverResult = { company?: string; assets?: MetaDiscoveredAsset[]; count?: number }
/** Result of crm_meta.register_manual_asset — manual registration of an asset discovery cannot see. */
export type MetaManualAssetResult = { company?: string; count?: number; verified?: boolean; channels?: Array<Record<string, unknown>>; error?: string | null }
export type MetaSystemUserAutomationResult = { action?: string; [key: string]: unknown }
export type MetaIntegrationStatus = {
  companies: string[]; availableCompanies?: string[]; channels: MetaChannel[]; connections: MetaConnection[]; sharedApp?: { id:string; name:string; appId?:string; loginConfigurationId?:string; embeddedConfigId?:string; graphApiVersion?:string; configured?:boolean } | null;
  oauthAvailable: boolean; authorizationConfigured?: boolean; systemTokenConfigured?: boolean; appIdConfigured?: boolean; appSecretConfigured?: boolean; loginConfigurationConfigured?: boolean; webhookTokenConfigured?: boolean;
  configurationMode?: string; configurationModes?: MetaConfigurationModeOption[];
  callbackUrl: string; leadWebhookUrl: string; oauthScopes?: string; grantedScopes?: string[]; capabilities?: Record<string, boolean>; missingCapabilities?: string[];
  capabilitySetup?: Record<string,{label:string;permissions:string[];assets:string[];action:string}>; setupSteps?: Array<{id:string;label:string;ready:boolean;action:string;external?:boolean}>;
  webhookHealth?: { callbackUrl:string; eventCount:number; lastEventAt:string|null; waitingForFirstEvent:boolean }; appConfigured: boolean;
}
export type MetaInteraction = { name:string; external_event_id?:string; parent_event_id?:string; channel:string; company:string; branch?:string; event_type:string; conversation_id?:string; direction?:string; content_type?:string; external_user_id?:string; sender_name?:string; sender_contact?:string; message_text?:string; payload_json?:string; crm_lead?:string; assigned_to?:string; status:string; received_at?:string }
export type MetaConversationThread = { conversationId:string; channel?:string; company?:string; branch?:string; senderName?:string; senderContact?:string; lastMessage?:string; lastDirection?:string; contentType?:string; lastReceivedAt?:string; crmLead?:string; assignedTo?:string; status?:string; pinned?:boolean; messageCount:number; latestInteraction?:string }
export const META_LEAD_STAGES = ['New', 'Engaged', 'Qualified', 'Won', 'Lost'] as const
export type MetaLeadStage = (typeof META_LEAD_STAGES)[number]

export type MetaLeadEvent = { name:string; meta_lead_id:string; channel:string; company:string; branch?:string; form_id?:string; campaign_id?:string; adset_id?:string; ad_id?:string; assigned_to?:string; status:string; stage?:string; crm_lead?:string; error_message?:string; received_at?:string }

export type MetaLeadAnalytics = {
  by_stage: Array<{ stage: string; count: number }>
  total: number
  conversion_rate: number
}
export type MetaCompanyUser = { id: string; fullName: string; designation?: string; department?: string }
export type MetaPageFollowers = { company?: string; pages?: Array<{ channel?: string; name?: string; page_id?: string; channel_type?: string; followers?: number | null }>; total?: number }
export type MetaInstagramAccount = { channel: string; name?: string; account_id?: string; status?: string; enabled?: number; username?: string | null; followers_count?: number | null; follows_count?: number | null; media_count?: number | null; profile_picture_url?: string | null; biography?: string | null; website?: string | null; error?: string | null }
export type MetaInstagramAccountsResponse = { company?: string; accounts?: MetaInstagramAccount[] }
export type MetaInstagramMedia = { id: string; caption?: string; media_type?: string; media_url?: string; permalink?: string; timestamp?: string; username?: string }
export type MetaConnectionSummary = MetaConnection & { channelCount: number }
export type MetaLoadAll = {
  company: string
  status: MetaIntegrationStatus
  connections: MetaConnectionSummary[]
  channels: MetaChannel[]
  inbox: {
    threads: MetaConversationThread[]
    threadTotal: number
    leads: MetaLeadEvent[]
    leadTotal: number
  }
  webhook: { callbackUrl?: string; eventCount?: number; lastEventAt?: string | null; waitingForFirstEvent?: boolean }
  backfill: { attempted: number; imported: number; skipped: number } | null
}
export type MetaConnectStart = { url: string; stateExpiresIn: number; redirectUri: string; connection: { id: string; name: string; company: string; status: string } }

export type MetaVerifyStatus = 'ok' | 'warn' | 'fail' | 'missing' | 'pending' | 'configured'
export type MetaVerifyCheck = { id: string; label: string; status: MetaVerifyStatus; detail: string; expected?: string | null }
export type MetaVerifyReport = { company: string; checkedAt?: string; checks: MetaVerifyCheck[]; callbackUrl?: string; leadWebhookUrl?: string }

export type MetaContact = {
  id: string; contactKey: string; company: string; channel: string; branch?: string | null;
  externalUserId?: string | null; displayName?: string | null; phone?: string | null; email?: string | null;
  locale?: string | null; avatarUrl?: string | null; consentStatus: string; tags: string[];
  crmLead?: string | null; crmCustomer?: string | null; firstSeenAt?: string | null; lastSeenAt?: string | null; notes?: string | null;
}

/** Conversation summary row attached to a contact detail payload. */
export type MetaContactConversation = {
  id: string; status: string; channel: string; channelType?: string | null;
  unreadCount: number; priority: string; assignedTo?: string | null; aiHandoff: number;
  messageCount: number; lastMessageAt?: string | null; lastMessage?: string | null; createdAt?: string | null;
}

/** Read-only summary of the CRM Lead linked to a contact (funnel visibility). */
export type MetaContactLeadSummary = {
  id: string; leadName?: string | null; status?: string | null; mobileNo?: string | null; email?: string | null;
  owner?: string | null; source?: string | null; organization?: string | null; createdAt?: string | null; updatedAt?: string | null;
}

export type MetaContactDeal = {
  id: string; status?: string | null; organization?: string | null; owner?: string | null;
  probability?: number | null; closeDate?: string | null; transactionDate?: string | null;
}

export type MetaContactDetail = {
  contact: MetaContact;
  conversations: MetaContactConversation[];
  messages: MetaMessage[];
  crmLead?: MetaContactLeadSummary | null;
  deals?: MetaContactDeal[];
}

export type MetaContactConvertResult = { contact: string; lead: string; created: boolean; leadStatus?: string | null }

/** Command-center payload for the /dashboard page (workshop.api.crm_meta.dashboard_summary). */
export type MetaDashboardSummary = {
  companies: string[]
  pipeline: { byStage: Array<{ stage: string; count: number }>; total: number; conversionRate: number }
  crmLeads: { byStatus: Array<{ key: string; count: number }>; total: number; today: number; week: number }
  crmDeals: { byStatus: Array<{ key: string; count: number }>; total: number }
  supplyChain: {
    serviceOrders: Array<{ key: string; count: number }>
    jobs: Array<{ key: string; count: number }>
    partRequests: Array<{ key: string; count: number }>
    purchaseOrders: Array<{ key: string; count: number }>
    total: number
  }
  inbox: { contacts: number; conversations: number; unread: number; messagesToday: number; messagesWeek: number }
  /** Outbound message delivery analytics (last 7 days); optional for older ERP builds. */
  delivery?: MetaDeliveryStats
  calls: { total: number; today: number; missed: number }
  webhooks: { last24h: number; failed: number }
  channels: Array<{ id: string; name: string; type: string; status: string; enabled: number }>
  activity: Array<{
    id: string
    channel: string
    channelType: string
    status: string
    unreadCount: number
    lastMessageAt: string
    lastMessage: string
  }>
}

export type MetaMessage = {
  id: string; externalMessageId: string; company: string; conversation: string; channel: string;
  direction: string; messageType: string; text?: string | null; templateName?: string | null; languageCode?: string | null;
  components?: unknown[] | null; mediaUrl?: string | null; status: string; errorMessage?: string | null;
  campaign?: string | null; sentAt?: string | null;
  /** 1 when the outbound message was generated by the AI engine. */
  ai?: number | null;
  /** Loose attachment fields — the backend DTO may name these differently per channel. */
  attachment?: string | null; attachmentType?: string | null; attachmentUrl?: string | null; fileUrl?: string | null; url?: string | null;
}

export type MetaConversation = {
  id: string; conversationKey: string; company: string; channel: string; channelType?: string | null;
  contact?: string | MetaContact | null; externalConversationId?: string | null; status: string; priority: string;
  assignedTo?: string | null; tags: string[]; unreadCount: number; slaDueAt?: string | null;
  lastMessageAt?: string | null; lastMessage?: string | null; createdAt?: string | null;
  /** 1 when a human has pinned the conversation — the AI stays silent until unpinned. */
  ai_handoff?: number | null;
  messages?: ApiListResponse<MetaMessage>;
}

/** Delivery analytics for outbound messages (meta_inbox.delivery_stats). */
export type MetaDeliveryStats = {
  company?: string | null
  days: number
  from: string
  totals: Record<string, number>
  total: number
  deliveryRate: number
  daily: Array<{ date: string } & Record<string, number>>
}

export type MetaWebhookEvent = {
  id: string; eventHash: string; company?: string | null; object?: string | null; entryId?: string | null;
  eventType?: string | null; status: string; attempts: number; accepted: number; errorMessage?: string | null;
  payload?: Record<string, unknown> | null; receivedAt?: string | null; processedAt?: string | null;
}

/** Ordered automation step. Step 0 fires immediately; later steps wait `delay_seconds` after the previous one. */
export type MetaAutomationStep = {
  delay_seconds: number
  reply_text?: string
  template_name?: string
  language_code?: string
}

export type MetaAutomationRule = {
  id: string; name: string; company: string; enabled: boolean; trigger: string; channel?: string | null; channelType?: string | null;
  keyword?: string | null; replyText?: string | null; templateName?: string | null; languageCode?: string | null; assignTo?: string | null; tag?: string | null;
  steps?: MetaAutomationStep[] | null;
}

export type MetaCannedReply = {
  name?: string; id?: string; title?: string; message?: string; body?: string; company?: string; language?: string | null;
}

/** AI engine provider adapters: Anthropic Claude, OpenAI, OpenRouter, or a custom OpenAI-compatible base URL (Ollama/vLLM). */
export type MetaAIProvider = 'claude' | 'openai' | 'openrouter' | 'custom'

/** Per-company AI settings from `workshop.api.meta_ai.get_settings`. The API key itself is never returned. */
export type MetaAISettings = {
  provider?: MetaAIProvider | string | null
  model?: string | null
  /** Whether a key is stored server-side. Backend may send 0/1 or boolean. */
  api_key_set?: boolean | number | null
  base_url?: string | null
  system_prompt?: string | null
  /** Comma-separated escalation keywords; backend may send a string or an array. */
  escalation_keywords?: string | string[] | null
  /** Backend may send 0/1 or boolean. */
  enabled?: boolean | number | null
}

/** Result of `workshop.api.meta_ai.test_settings`. */
export type MetaAITestResult = { ok: boolean; latency_ms?: number | null; error?: string | null }

export type MetaWhatsAppOnboarding = {
  display_name_status?: string | null
  business_verification_status?: string | null
  phone_number_status?: string | null
  notes?: string | null
}

/** Payload of `workshop.api.meta_onboarding.get_embedded_config`. */
export type MetaEmbeddedConfig = {
  enabled?: boolean | number | null
  config_id?: string | null
  app_id?: string | null
  version?: string | null
}

/** Result of `workshop.api.meta_onboarding.embedded_exchange`. */
export type MetaEmbeddedExchangeResult = {
  ok?: boolean
  business_id?: string | null
  waba_id?: string | null
  phone_number_id?: string | null
  status?: string | null
  notes?: string | null
}

export type MetaTemplateSummary = { id?: string; status?: string; category?: string; language?: string }

/** Call log row from `workshop.api.meta_calls.list_calls`. */
export type MetaCallRow = {
  name: string
  company: string
  channel: string
  call_id: string
  /** 'inbound' | 'outbound' */
  direction: string
  from_number: string
  to_number: string
  /** 'ringing' | 'answered' | 'ended' | 'missed' | 'failed' */
  status: string
  duration_seconds: number
  started_at: string
  ended_at: string
  contact?: string | null
  error_message?: string | null
  /** Provider recording URL when the channel exposes one; absent/null otherwise. */
  recording_url?: string | null
}

/** Result of `workshop.api.meta_calls.initiate_call`. */
export type MetaCallInitiateResult = { call_id?: string; status?: string }

/** Call note row from `workshop.api.meta_calls.list_call_notes`. */
export type MetaCallNote = {
  name: string
  call_id: string
  body: string
  /** Free-form URLs; backend may send a newline/comma separated string or an array. */
  links?: string | string[] | null
  created_by?: string | null
  created_at?: string | null
}

export type MetaCallNoteList = ApiListResponse<MetaCallNote>

/** `workshop.api.telephony.configuration_status` — provider readiness for VoIP/SIP. */
export type TelephonyConfigurationStatus = {
  enabled: boolean
  configured: boolean
  provider: string | null
  callerId: string | null
  defaultExtensionConfigured: boolean
  supports: { voice: boolean; video: boolean; inboundEvents: boolean }
}

/** `workshop.api.telephony.settings_detail` — manager-only provider settings (secrets never included). */
export type TelephonySettingsDetail = {
  enabled: boolean
  provider: string
  baseUrl: string
  apiPath: string
  username: string
  authType: string
  outboundEndpoint: string
  outboundContext: string
  defaultExtension: string
  callerId: string
  requestTimeoutSecs: number
  verifyTls: boolean
  notes: string
  passwordConfigured: boolean
  tokenConfigured: boolean
  webhookSecretConfigured: boolean
}

/** `workshop.api.telephony.originate` return value (CW Call Record DTO). */
export type TelephonyCallRecord = {
  id: string
  appointmentId?: string | null
  customerId?: string | null
  customerName?: string
  direction?: string
  durationSecs?: number
  startedAt?: string | null
  notes?: string
  createdBy?: string
  provider?: string
  externalCallId?: string | null
  fromNumber?: string | null
  toNumber?: string | null
  status?: string
  endedAt?: string | null
  failureReason?: string | null
  leadId?: string | null
  queue?: string | null
  recordingUrl?: string | null
}

/** Provider call-history row (BOL IPTSP lookup by phone). */
export type TelephonyHistoryRow = {
  extension: string
  destination: string
  startedAt: string
  durationSecs: number
  status: string
  recordingUrl?: string | null
  externalCallId?: string | null
  leadId?: string | null
}

export type TelephonyHistoryResult = {
  data: TelephonyHistoryRow[]
  meta: { page: number; pageSize: number; total: number; lastPage: number }
}

export type MetaBroadcast = {
  id: string; name: string; company: string; channel: string; status: string; audienceTag?: string | null;
  templateName?: string | null; languageCode?: string | null; message?: string | null; scheduledAt?: string | null; sentCount?: number; lastError?: string | null;
}

/** In-app notification row from `workshop.api.meta_notifications.list`. */
export type MetaNotification = {
  name: string
  title: string
  body?: string | null
  kind?: string | null
  read?: boolean | number
  created_at?: string | null
}

export type MetaNotificationList = ApiListResponse<MetaNotification>

/** Team analytics payload from `workshop.api.meta_team.analytics`. Backend may return nulls early. */
export type MetaTeamAnalytics = {
  sla?: {
    open_conversations?: number | null
    unassigned?: number | null
    avg_first_response_seconds?: number | null
    breaches_24h?: number | null
  } | null
  funnel?: {
    by_stage?: Array<{ stage: string; count: number }> | null
    total?: number | null
    conversion_rate?: number | null
  } | null
  roi?: {
    broadcasts_sent?: number | null
    broadcasts_failed?: number | null
    automation_triggers?: number | null
    templates_pending?: number | null
  } | null
  calls?: {
    inbound?: number | null
    outbound?: number | null
    missed?: number | null
  } | null
}

/** Ads campaign row from `workshop.api.meta_ads.list_campaigns`. */
export type AdsCampaign = {
  name?: string | null
  campaign_id?: string | null
  company?: string | null
  objective?: string | null
  status?: string | null
  daily_budget?: number | string | null
  currency?: string | null
  started_at?: string | null
  updated_at?: string | null
  /** Inline insights when the backend includes them; loose metric map. */
  insights?: Record<string, unknown> | null
}

/** Catalog product row from `workshop.api.meta_catalog.list_products`. */
export type CatalogProduct = {
  name?: string | null
  product_id?: string | null
  company?: string | null
  catalog_id?: string | null
  title?: string | null
  description?: string | null
  price?: number | string | null
  currency?: string | null
  image_url?: string | null
  status?: string | null
  in_stock?: boolean | number | null
}

/** Web push client state. Subscription JSON is stored server-side only; never in browser storage. */
export type PushState = {
  supported: boolean
  permission: NotificationPermission | 'unsupported'
  subscribed: boolean
  vapidEnabled: boolean
}

/** Subscription plan on the current company's Stripe-backed subscription. */
export type MetaBillingPlan = {
  id?: string | null
  name?: string | null
  price_monthly?: number | string | null
  currency?: string | null
  /** Billing interval, e.g. 'month'. */
  interval?: string | null
}

/** Current-period metered usage. Every counter may be null until metering lands. */
export type MetaBillingUsage = {
  messages_sent?: number | null
  broadcasts_sent?: number | null
  calls_initiated?: number | null
  ai_requests?: number | null
  period_start?: string | null
  period_end?: string | null
}

/** Per-plan quota caps. Null/absent means unlimited or not metered yet. */
export type MetaBillingLimits = {
  messages?: number | null
  broadcasts?: number | null
  calls?: number | null
  ai_requests?: number | null
}

/**
 * Billing status from `workshop.api.meta_billing.get_status`. Stripe keys live in
 * Frappe site config — nothing secret is ever returned here.
 */
export type MetaBillingStatus = {
  /** Backend may send 0/1 or boolean. */
  stripe_configured?: boolean | number | null
  /** Stripe environment the secret key belongs to: test | live. */
  stripe_mode?: string | null
  /** Backend may send 0/1 or boolean. */
  webhook_configured?: boolean | number | null
  plan?: MetaBillingPlan | null
  usage?: MetaBillingUsage | null
  limits?: MetaBillingLimits | null
  /** Present only when Stripe is configured. */
  checkout_url?: string | null
  portal_url?: string | null
}

/** Write-only credential save result: readiness flags, never secrets. */
export type MetaBillingSaveResult = {
  stripe_configured?: boolean | number | null
  stripe_mode?: string | null
  webhook_configured?: boolean | number | null
  plans_configured?: boolean | number | null
}

/**
 * Go-Live Control readiness checklist from `workshop.api.meta_golive.get_golive_status`.
 * Secrets only ever appear as booleans; `detail` may carry the App ID or a count.
 */
export type GoliveCheck = {
  key: string
  label: string
  /** Backend sends 0/1. */
  ok: number
  detail?: string | null
}

export type GoliveStatus = {
  /** 1 when every check passes. */
  ready?: number | boolean | null
  checks?: GoliveCheck[] | null
  counts?: { channels?: number | null; whatsapp_channels?: number | null } | null
  graph_api_version?: string | null
}

export type GoliveVerifyResult = {
  ok?: number | boolean | null
  app_id?: string | null
  detail?: string | null
}

export type GoliveWebhookResult = {
  ok?: number | boolean | null
  fields?: string[] | null
}

export type GoliveSubscriptions = {
  fields?: string[] | null
}

export type GoliveWhatsappNumber = {
  id?: string | null
  display_number?: string | null
  verified_name?: string | null
  code_verification_status?: string | null
  quality_rating?: string | null
}

export type GoliveWhatsappNumbers = {
  numbers?: GoliveWhatsappNumber[] | null
}

export type GoliveTemplate = {
  name?: string | null
  status?: string | null
  category?: string | null
  language?: string | null
}

export type GoliveTemplates = {
  templates?: GoliveTemplate[] | null
  total?: number | null
}

export type GoliveSystemUserResult = {
  ok?: number | boolean | null
  /** 1 when a token is stored, 0 when cleared. */
  configured?: number | boolean | null
  /** 'company' when scoped to a company, 'platform' for the fallback token. */
  scope?: 'company' | 'platform' | null
  /** Company the token was stored against, when scope is 'company'. */
  company?: string | null
}

export type ApiListResponse<T> = {
  data: T[]
  meta: {
    page: number
    pageSize: number
    total: number
    [key: string]: number
  }
}

export type CWRoleDto = {
  id: string
  name: string
  description?: string
}

export type RegistrationOcrResult = {
  fileId: string
  fileUrl: string
  rawText: string
  registrationNo: string
  components: {
    city: string
    region: string
    vehicleClass: string
    series: string
    number: string
  }
  confidence: number
  engine: string
  formatValid: boolean
  requiresConfirmation: boolean
  needsRetake: boolean
}

/**
 * Response of the public data-deletion request flow
 * (`workshop.api.meta_deletion.request_user` via /api/meta/data-deletion-request).
 * Backend P-H owns rate limiting + identity verification.
 */
export type MetaDeletionTicket = {
  ok: boolean
  ticket: string
  notes?: string | null
}

export type QueryValue = string | number | boolean | null | undefined

export type RequestOptions = {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'
  body?: unknown
  headers?: Record<string, string>
  silent?: boolean
}
