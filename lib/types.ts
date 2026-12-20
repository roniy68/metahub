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
export type MetaConnection = { id: string; name: string; company: string; enabled: boolean; appConfigured?: boolean; appId?: string; loginConfigurationId?: string; graphApiVersion?: string; tokenConfigured?: boolean; status?: string; lastError?: string | null }
export type MetaIntegrationStatus = {
  companies: string[]; channels: MetaChannel[]; connections: MetaConnection[]; sharedApp?: { id:string; name:string; appId?:string; loginConfigurationId?:string; graphApiVersion?:string; configured?:boolean } | null;
  oauthAvailable: boolean; authorizationConfigured?: boolean; appIdConfigured?: boolean; appSecretConfigured?: boolean; loginConfigurationConfigured?: boolean; webhookTokenConfigured?: boolean;
  callbackUrl: string; leadWebhookUrl: string; oauthScopes?: string; grantedScopes?: string[]; capabilities?: Record<string, boolean>; missingCapabilities?: string[];
  capabilitySetup?: Record<string,{label:string;permissions:string[];assets:string[];action:string}>; setupSteps?: Array<{id:string;label:string;ready:boolean;action:string;external?:boolean}>;
  webhookHealth?: { callbackUrl:string; eventCount:number; lastEventAt:string|null; waitingForFirstEvent:boolean }; appConfigured: boolean;
}
export type MetaInteraction = { name:string; external_event_id?:string; channel:string; company:string; branch?:string; event_type:string; conversation_id?:string; direction?:string; content_type?:string; external_user_id?:string; sender_name?:string; sender_contact?:string; message_text?:string; crm_lead?:string; assigned_to?:string; status:string; received_at?:string }
export type MetaConversationThread = { conversationId:string; channel?:string; company?:string; branch?:string; senderName?:string; senderContact?:string; lastMessage?:string; lastDirection?:string; contentType?:string; lastReceivedAt?:string; crmLead?:string; assignedTo?:string; status?:string; messageCount:number; latestInteraction?:string }
export type MetaLeadEvent = { name:string; meta_lead_id:string; channel:string; company:string; branch?:string; form_id?:string; campaign_id?:string; adset_id?:string; ad_id?:string; assigned_to?:string; status:string; crm_lead?:string; error_message?:string; received_at?:string }
export type MetaCompanyUser = { id: string; fullName: string; designation?: string; department?: string }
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

export type QueryValue = string | number | boolean | null | undefined

export type RequestOptions = {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'
  body?: unknown
  headers?: Record<string, string>
  silent?: boolean
}
