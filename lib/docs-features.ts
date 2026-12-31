import type { ComponentType } from 'react'
import { InstagramGlyph } from '@/components/meta/channel-glyphs'
import {
  BadgeCheck,
  Bell,
  Bot,
  Building2,
  CalendarClock,
  CreditCard,
  FileText,
  Globe,
  LayoutDashboard,
  LineChart,
  Megaphone,
  MessageSquare,
  Newspaper,
  Phone,
  Rocket,
  ShieldCheck,
  Sparkles,
  Target,
  UserPlus,
  Users,
  Webhook,
  Workflow,
  Zap,
} from 'lucide-react'

export type DocsFeature = {
  id: string
  title: string
  summary: string
  details: string[]
  href?: string
  icon: ComponentType<{ className?: string }>
  roles?: string
}

export type DocsGroup = {
  id: string
  label: string
  blurb: string
  icon: ComponentType<{ className?: string }>
  features: DocsFeature[]
}

/**
 * In-app feature guide content for the Docs button. Static, client-safe
 * product knowledge only — never ERP credentials, tokens, or account detail.
 */
export const DOCS_GROUPS: DocsGroup[] = [
  {
    id: 'start',
    label: 'Start here',
    blurb: 'Session, company scope, and how access works.',
    icon: BadgeCheck,
    features: [
      {
        id: 'session',
        title: 'Session & sign-in',
        summary: 'Sign in once with your ERP account; the session is cookie-based and server-owned.',
        details: [
          'Login exchanges credentials against the ERP and stores an HttpOnly session cookie — no tokens in the browser.',
          'Every mutating request carries a CSRF token automatically; origin checks guard API routes.',
          'Sign out from the profile menu (avatar, bottom of the sidebar) or the navbar dropdown.',
        ],
        icon: ShieldCheck,
      },
      {
        id: 'company',
        title: 'Company switcher',
        summary: 'Scope the whole workspace to one company from the sidebar.',
        details: [
          'Pick a company in the sidebar switcher; pages, inbox, leads, and metrics all re-scope to it.',
          'Scoping is a UI convenience — the ERP remains the final boundary and enforces your real access.',
          'With no company selected you see everything your account is allowed to see.',
        ],
        href: '/dashboard',
        icon: Building2,
      },
      {
        id: 'roles',
        title: 'Roles & access',
        summary: 'Meta roles control which surfaces you see; admins bypass restrictions.',
        details: [
          'Meta Manager: full control — automations, broadcasts, templates, webhooks, go-live, billing.',
          'Meta Agent: conversations, contacts, leads, calls.',
          'Meta Content: feed, comments, Instagram, publishing surfaces.',
          'Meta Analyst: read-only dashboards, insights, and lead views.',
          'Frappe RBAC and shop scoping on the ERP are the final authority — UI guards are never security.',
        ],
        icon: Users,
      },
      {
        id: 'notifications',
        title: 'Notifications & toasts',
        summary: 'Live event toasts and a notification bell keep you current without refreshing.',
        details: [
          'Realtime events (new messages, webhook activity) surface as expandable toasts you can click through to the source.',
          'The notification bell in the navbar aggregates alerts; read state syncs with the ERP.',
        ],
        href: '/dashboard',
        icon: Bell,
      },
    ],
  },
  {
    id: 'dashboard',
    label: 'Dashboard',
    blurb: 'Your command center — live business signal on one page.',
    icon: LayoutDashboard,
    features: [
      {
        id: 'command-center',
        title: 'Command center',
        summary: 'Live Meta + CRM metrics scoped to the selected company.',
        details: [
          'Pipeline funnel: lead → deal → supply stages with counts.',
          'CRM leads and deals overview, inbox volume, call activity, webhook health.',
          'Connected channels and recent activity stream straight from the ERP.',
        ],
        href: '/dashboard',
        icon: LineChart,
      },
      {
        id: 'quick-actions',
        title: 'Quick actions',
        summary: 'One-tap shortcuts into the main work surfaces.',
        details: [
          'Jump to MetaHub workspace, calls, contacts, leads, automations, broadcasts, and more.',
        ],
        href: '/dashboard',
        icon: Rocket,
      },
    ],
  },
  {
    id: 'metahub',
    label: 'MetaHub workspace',
    blurb: 'The /meta hub — every Meta surface in one place.',
    icon: Globe,
    features: [
      {
        id: 'overview-setup',
        title: 'Overview & Setup',
        summary: 'Connect accounts, verify webhooks, and start features in one flow.',
        details: [
          'Overview shows connection state per company and runs asset sync.',
          'Setup supports OAuth connect, manual credentials, or a system-user token — pick whatever your app review stage allows.',
          'Save-and-start: configuring credentials immediately enables the matching features.',
        ],
        href: '/meta',
        icon: Webhook,
      },
      {
        id: 'inbox',
        title: 'Inbox',
        summary: 'Unified chat across WhatsApp, Messenger, and Instagram — WhatsApp-desktop style.',
        details: [
          'Fixed conversation list and detail panes with a fixed composer; only content scrolls.',
          'Sent ticks, typing overlay, avatars, channel chips to distinguish WhatsApp / Messenger / Instagram.',
          'Pin important conversations, assign threads to teammates, reply with templates or canned replies.',
          'New inbound messages arrive live over the realtime socket — no refresh needed.',
        ],
        href: '/meta',
        icon: MessageSquare,
        roles: 'Meta Manager / Meta Agent',
      },
      {
        id: 'feed-comments',
        title: 'Feed & Comments',
        summary: 'Page feed posts with media, plus full comment management.',
        details: [
          'Feed shows posts as Meta Business does: author, pictures, reactions, comments in-thread.',
          'Like, comment, reply, and hide from the UI; convert commenters into CRM leads.',
          'Comments tab lists page comments for moderation with the same actions.',
        ],
        href: '/meta',
        icon: Newspaper,
        roles: 'Content roles and above',
      },
      {
        id: 'instagram-followers',
        title: 'Instagram & Followers',
        summary: 'IG surfaces and audience detail.',
        details: [
          'Instagram tab covers connected IG business assets and their content.',
          'Followers tab lists subscriber/follower details so you can act on your audience.',
        ],
        href: '/meta',
        icon: InstagramGlyph,
      },
      {
        id: 'leads-ads-catalog',
        title: 'Lead Ads, Ads & Catalog',
        summary: 'Growth surfaces: lead forms, campaigns, and commerce.',
        details: [
          'Lead Ads: sync lead form responses, create/link CRM leads, assign owners.',
          'Ads & Insights: campaign status, budgets, and performance insights.',
          'Catalog: products, pricing, and availability synced from the commerce catalog.',
        ],
        href: '/meta',
        icon: Target,
      },
      {
        id: 'publish-signup',
        title: 'Publish & Signup',
        summary: 'Post to your pages and capture signups embedded in Meta.',
        details: [
          'Publish queues posts to connected pages and shows delivery state.',
          'Signup embeds signup surfaces so Meta users convert into contacts and leads.',
        ],
        href: '/meta',
        icon: UserPlus,
      },
    ],
  },
  {
    id: 'growth',
    label: 'Growth & CRM',
    blurb: 'Turn conversations into pipeline — lead to supply chain.',
    icon: Target,
    features: [
      {
        id: 'contacts',
        title: 'Contacts',
        summary: 'Every chat counterpart, with full detail and segments.',
        details: [
          'Open a contact for full profile, channel history, and linked CRM records.',
          'Tag contacts to build segments; filter lists by tag or channel.',
          'Promote a contact to a lead in one action — it flows into the CRM funnel.',
        ],
        href: '/meta/contacts',
        icon: Users,
        roles: 'Meta Manager / Meta Agent',
      },
      {
        id: 'leads-deals',
        title: 'Leads → Deals → Supply',
        summary: 'The full CRM chain from a Meta conversation to production.',
        details: [
          'Meta leads (lead ads, inbox, signup) become CRM leads with source attribution.',
          'Leads convert to deals; deals drive the production/supply stages shown on the dashboard.',
          'Assignment and stage updates stay in sync with the ERP CRM.',
        ],
        href: '/meta/leads',
        icon: Target,
      },
      {
        id: 'automations',
        title: 'Automations',
        summary: 'Rule-based responders: trigger → conditions → actions.',
        details: [
          'Compose rules visually: fire on inbound messages, keywords, or contact events.',
          'Actions can reply, tag, assign, or hand off to a human — with AI fallback configured in AI Settings.',
        ],
        href: '/meta/automations',
        icon: Workflow,
        roles: 'Meta Manager',
      },
      {
        id: 'broadcasts',
        title: 'Broadcasts',
        summary: 'Segment-targeted campaigns with scheduling.',
        details: [
          'Pick a channel, audience tag, and template or free text; schedule for later or send now.',
          'Delivery status and failures are tracked per broadcast.',
        ],
        href: '/meta/broadcasts',
        icon: Megaphone,
        roles: 'Meta Manager',
      },
      {
        id: 'templates',
        title: 'Templates & canned replies',
        summary: 'Reusable message building blocks.',
        details: [
          'Templates page manages message templates used by broadcasts and the inbox composer.',
          'Canned replies (Replies tab in /meta) are quick snippets for agents.',
        ],
        href: '/meta/templates',
        icon: FileText,
        roles: 'Meta Manager',
      },
      {
        id: 'ai',
        title: 'AI settings',
        summary: 'Pluggable AI adapters with per-company behavior.',
        details: [
          'Choose the AI provider and model per company; set tone and language rules.',
          'Handoff rules decide when a conversation escalates to a human agent.',
        ],
        href: '/meta/ai-settings',
        icon: Bot,
        roles: 'Meta Manager',
      },
    ],
  },
  {
    id: 'ops',
    label: 'Operations',
    blurb: 'Calls, webhooks, go-live, and billing.',
    icon: Phone,
    features: [
      {
        id: 'calls',
        title: 'Calls',
        summary: 'WhatsApp Business calling plus VoIP/SIP surfaces.',
        details: [
          'Call log with direction, duration, and outcome; completion alerts notify WhatsApp managers.',
          'Telephony panel configures SIP/VoIP credentials (write-only — secrets never come back to the browser).',
        ],
        href: '/meta/calls',
        icon: Phone,
      },
      {
        id: 'webhooks',
        title: 'Webhooks console',
        summary: 'See every Meta webhook delivery and its processing result.',
        details: [
          'Raw payload history with signature verification state and error messages.',
          'Tolerant parsing handles console test payloads as well as production deliveries.',
        ],
        href: '/meta/webhooks',
        icon: Webhook,
        roles: 'Meta Manager',
      },
      {
        id: 'golive',
        title: 'Go-Live control',
        summary: 'Compliance checklist and launch gate for the Meta app.',
        details: [
          'Tracks App Review readiness, data deletion policy, and advanced access requirements.',
          'Admins use it to confirm every go-live condition before flipping the app Live.',
        ],
        href: '/meta/golive',
        icon: Rocket,
        roles: 'Meta Manager',
      },
      {
        id: 'billing',
        title: 'Billing',
        summary: 'Stripe credentials and usage tracking.',
        details: [
          'Enter Stripe keys through a write-only panel — secrets are never returned by any API.',
          'Usage metering feeds plan limits and invoices.',
        ],
        href: '/meta/billing',
        icon: CreditCard,
        roles: 'Meta Manager',
      },
    ],
  },
  {
    id: 'how',
    label: 'How it works',
    blurb: 'Under the hood: realtime, sync, and security.',
    icon: Sparkles,
    features: [
      {
        id: 'realtime',
        title: 'Realtime updates',
        summary: 'Live message and event push over the Frappe socket.io transport.',
        details: [
          'Meta webhooks land in the ERP, publish to redis, and push to your browser over WebSocket.',
          'If the socket drops, a watermark poll fallback keeps the UI live automatically.',
        ],
        icon: Zap,
      },
      {
        id: 'sync',
        title: 'Sync & dedupe',
        summary: 'History sync and webhooks update the same records — never duplicate.',
        details: [
          'Each tab has a sync button that pulls history from Graph API v27.0.',
          'Webhook deliveries and syncs upsert by external id, so records update in place.',
        ],
        icon: CalendarClock,
      },
      {
        id: 'security',
        title: 'Security model',
        summary: 'Server-side enforcement at every boundary.',
        details: [
          'Browser talks only to same-origin /api routes; ERP credentials never reach client code.',
          'Mutations require CSRF + origin checks; role checks run server-side on every protected route.',
          'Frappe RBAC and shop scoping remain the final authorization boundary.',
        ],
        icon: ShieldCheck,
      },
    ],
  },
]