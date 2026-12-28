import {
  BadgeCheck,
  CreditCard,
  FileText,
  Globe,
  KeyRound,
  LayoutDashboard,
  Megaphone,
  MessageSquare,
  Phone,
  Rocket,
  ShieldCheck,
  Sparkles,
  Target,
  Users,
  Workflow,
  type LucideIcon,
} from 'lucide-react'
import { hasRole } from '@/lib/auth/roles'
import type { Role, SessionUser } from '@/lib/types'

export type NavItem = {
  label: string
  href: string
  icon: LucideIcon
  roles: Role[]
  exact?: boolean
}

export type NavGroup = {
  label: string
  items: NavItem[]
}

export const ALL_ROLES: Role[] = [
  'Admin',
  'Guard',
  'Job Creation',
  'CRE',
  'Service Advisor',
  'Service Engineer',
  'Technician',
  'QC',
  'Parts',
  'Procurement',
  'Accounts',
  'Meta Manager',
  'Meta Agent',
  'Meta Content',
  'Meta Analyst',
]

/** Conversation surfaces (inbox/contacts) stay Manager/Agent only. */
export const META_ROLES: Role[] = ['Meta Manager', 'Meta Agent']

/** Read-only dashboard surfaces: Manager/Agent plus Meta Analyst. */
export const META_ANALYST_ROLES: Role[] = [...META_ROLES, 'Meta Analyst']

/**
 * Template navigation. Add groups/items here as feature routes land.
 * Items are role-filtered by the session user; elevated flags bypass the list.
 */
export const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Workspace',
    items: [
      {
        label: 'Dashboard',
        href: '/dashboard',
        icon: LayoutDashboard,
        roles: ALL_ROLES,
        exact: true,
      },
      {
        label: 'MetaHub',
        href: '/meta',
        icon: Globe,
        roles: [...META_ROLES, 'Meta Content', 'Meta Analyst'],
      },
      {
        label: 'Inbox',
        href: '/meta/inbox',
        icon: MessageSquare,
        roles: META_ROLES,
      },
      {
        label: 'Calls',
        href: '/meta/calls',
        icon: Phone,
        roles: META_ANALYST_ROLES,
      },
      {
        label: 'Contacts',
        href: '/meta/contacts',
        icon: Users,
        roles: META_ROLES,
      },
      {
        label: 'Leads',
        href: '/meta/leads',
        icon: Target,
        roles: META_ANALYST_ROLES,
      },
      {
        label: 'Automations',
        href: '/meta/automations',
        icon: Workflow,
        roles: ['Meta Manager'],
      },
      {
        label: 'Broadcasts',
        href: '/meta/broadcasts',
        icon: Megaphone,
        roles: ['Meta Manager'],
      },
      {
        label: 'Templates',
        href: '/meta/templates',
        icon: FileText,
        roles: ['Meta Manager'],
      },
      {
        label: 'AI Settings',
        href: '/meta/ai-settings',
        icon: Sparkles,
        roles: ['Meta Manager'],
      },
      {
        label: 'Webhooks',
        href: '/meta/webhooks',
        icon: ShieldCheck,
        roles: ['Meta Manager'],
      },
      {
        label: 'Go-Live',
        href: '/meta/golive',
        icon: Rocket,
        roles: ['Meta Manager'],
      },
      {
        label: 'Billing',
        href: '/meta/billing',
        icon: CreditCard,
        roles: ['Meta Manager'],
      },
      {
        label: 'Session',
        href: '/dashboard#session',
        icon: ShieldCheck,
        roles: ALL_ROLES,
        exact: true,
      },
      {
        label: 'Access',
        href: '/dashboard#access',
        icon: BadgeCheck,
        roles: ALL_ROLES,
        exact: true,
      },
      {
        label: 'Capabilities',
        href: '/dashboard#capabilities',
        icon: KeyRound,
        roles: ALL_ROLES,
        exact: true,
      },
    ],
  },
]

export function hrefPath(href: string): string {
  return href.split('#')[0]
}

export function hrefHash(href: string): string {
  const index = href.indexOf('#')
  return index >= 0 ? href.slice(index) : ''
}

export function visibleNavGroups(groups: NavGroup[], user: SessionUser): NavGroup[] {
  const elevated = user.isAdministrator || user.isWorkshopAdmin

  return groups
    .map((group) => ({
      ...group,
      items: group.items.filter(
        (item) => elevated || item.roles.length === 0 || hasRole(user.roles, item.roles),
      ),
    }))
    .filter((group) => group.items.length > 0)
}

export function findActiveNavItem(
  groups: NavGroup[],
  pathname: string,
  hash = '',
): NavItem | undefined {
  const candidates = groups.flatMap((group) => group.items)

  const matches = candidates.filter((item) => {
    const path = hrefPath(item.href)
    const samePath =
      pathname === path || (!item.exact && pathname.startsWith(`${path}/`))

    if (!samePath) return false

    const itemHash = hrefHash(item.href)
    return !itemHash || hash === itemHash
  })

  return matches.sort((a, b) => {
    const hashDiff = hrefHash(b.href).length - hrefHash(a.href).length
    if (hashDiff) return hashDiff
    return hrefPath(b.href).length - hrefPath(a.href).length
  })[0]
}
