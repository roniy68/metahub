export const ERP_BASE_URL = (process.env.ERP_BASE_URL ?? 'https://cw.elfbd.com').replace(/\/$/, '')

export const SESSION_COOKIE_NAME = 'sid'
export const COMPANY_COOKIE_NAME = 'cw_company'
export const CSRF_HEADER = 'X-Frappe-CSRF-Token'
export const COMPANY_HEADER = 'X-CW-Company'
export const REQUESTED_WITH_HEADER = 'X-CW-Requested-With'
export const REQUESTED_WITH_VALUE = 'workshop-next'

export const AUTH_PATHS = {
  csrf: '/api/auth/csrf',
  login: '/api/auth/login',
  me: '/api/auth/me',
  logout: '/api/auth/logout',
  upload: '/api/upload',
} as const

export const ERP_METHODS = {
  csrfToken: '/api/method/workshop.api.auth.csrf_token',
  login: '/api/method/workshop.api.auth.login',
  me: '/api/method/workshop.api.auth.me',
  logout: '/api/method/workshop.api.auth.logout',
  navigation: '/api/method/workshop.api.portal.navigation',
  listUsers: '/api/method/workshop.api.users.list',
  listRoles: '/api/method/workshop.api.roles.list',
  createUser: '/api/method/workshop.api.users.create',
  updateUser: '/api/method/workshop.api.users.update',
  setUserStatus: '/api/method/workshop.api.users.set_status',
  heartbeat: '/api/method/workshop.api.users.heartbeat',
  registrationOcr: '/api/method/workshop.api.ocr.registration_plate',
  uploadFile: '/api/method/upload_file',
  metaIntegrationStatus: '/api/method/workshop.api.crm_meta.integration_status',
  metaSaveConnection: '/api/method/workshop.api.crm_meta.save_connection',
  metaSaveAppProfile: '/api/method/workshop.api.crm_meta.save_app_profile',
  metaOauthStart: '/api/method/workshop.api.crm_meta.oauth_start',
  metaConnectStart: '/api/method/workshop.api.crm_meta.connect_start',
  metaLoadAll: '/api/method/workshop.api.crm_meta.load_all',
  metaInboxContacts: '/api/method/workshop.api.meta_inbox.contacts',
  metaInboxSaveContact: '/api/method/workshop.api.meta_inbox.save_contact',
  metaInboxSetContactTags: '/api/method/workshop.api.meta_inbox.set_contact_tags',
  metaInboxConversations: '/api/method/workshop.api.meta_inbox.conversations',
  metaInboxConversationDetail: '/api/method/workshop.api.meta_inbox.conversation_detail',
  metaInboxAssignConversation: '/api/method/workshop.api.meta_inbox.assign_conversation',
  metaInboxConversationStatus: '/api/method/workshop.api.meta_inbox.set_conversation_status',
  metaInboxSendMessage: '/api/method/workshop.api.meta_inbox.send_inbox_message',
  metaWebhookEvents: '/api/method/workshop.api.meta_webhooks.events',
  metaWebhookEventRetry: '/api/method/workshop.api.meta_webhooks.retry',
  metaEnsureWebhookToken: '/api/method/workshop.api.crm_meta.ensure_webhook_token',
  metaAvailableAssets: '/api/method/workshop.api.crm_meta.available_assets',
  metaImportAssets: '/api/method/workshop.api.crm_meta.import_assets',
  metaSyncAssets: '/api/method/workshop.api.crm_meta.sync_assets',
  metaSubscribeChannel: '/api/method/workshop.api.crm_meta.subscribe_channel',
  metaLeadEvents: '/api/method/workshop.api.crm_meta.lead_events',
  metaAssignLeadEvent: '/api/method/workshop.api.crm_meta.assign_lead_event',
  metaCreateLead: '/api/method/workshop.api.crm_meta.create_lead',
  metaInteractions: '/api/method/workshop.api.crm_meta.interactions',
  metaConversationThreads: '/api/method/workshop.api.crm_meta.conversation_threads',
  metaCompanyUsers: '/api/method/workshop.api.crm_meta.company_users',
  metaAssignConversation: '/api/method/workshop.api.crm_meta.assign_conversation',
  metaSendMessage: '/api/method/workshop.api.crm_meta.send_message',
  metaSendTemplateMessage: '/api/method/workshop.api.crm_meta.send_template_message',
  metaReplyComment: '/api/method/workshop.api.crm_meta.reply_comment',
  metaSyncHistory: '/api/method/workshop.api.crm_meta.sync_history',
  metaAssetObjects: '/api/method/workshop.api.crm_meta.asset_objects',
  metaAssetInsights: '/api/method/workshop.api.crm_meta.asset_insights',
  metaUpdateAdObject: '/api/method/workshop.api.crm_meta.update_ad_object',
  metaSaveCatalogProduct: '/api/method/workshop.api.crm_meta.save_catalog_product',
  metaPublishPost: '/api/method/workshop.api.crm_meta.publish_post',
  metaConfigurationStatus: '/api/method/workshop.api.communications.meta_configuration_status',
} as const
