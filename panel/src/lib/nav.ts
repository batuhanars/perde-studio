import {
  Banknote,
  Calculator,
  CalendarDays,
  Archive,
  LayoutDashboard,
  Library,
  Tags,
  Building2,
  LifeBuoy,
  MessagesSquare,
  Megaphone,
  Package,
  PackageSearch,
  Receipt,
  ScrollText,
  Settings,
  SlidersHorizontal,
  Trash2,
  UserRound,
  Users,
} from 'lucide-vue-next'
import type { Component } from 'vue'

export interface NavItem {
  name: string
  labelKey: string
  icon: Component
  path: string
  /** Üst çubukta hızlı bağlantı olarak da görünür. */
  quickLink?: boolean
  /** Yalnız sistem yöneticisine görünür. */
  adminOnly?: boolean
  /** Firma modülü: firmasız yöneticiye gösterilmez. */
  companyOnly?: boolean
  /** Menü satırında sayı rozeti gösterilecek kaynak. */
  badge?: 'pendingPayments' | 'pendingDeletions' | 'waitingSupport' | 'newReplies'
}

export interface NavGroup {
  titleKey: string
  items: NavItem[]
}

// Yeni modül = ilgili gruba bir satır. Sol menü ve üst çubuk bu listeden türer.
export const navGroups: NavGroup[] = [
  {
    titleKey: 'nav.groups.reports',
    items: [
      {
        name: 'home',
        labelKey: 'nav.home',
        icon: LayoutDashboard,
        path: '/',
        quickLink: true,
        companyOnly: true,
      },
      {
        name: 'accounting',
        labelKey: 'nav.accounting',
        icon: Calculator,
        path: '/accounting',
        quickLink: true,
        companyOnly: true,
      },
    ],
  },
  {
    titleKey: 'nav.groups.records',
    items: [
      {
        name: 'customers',
        labelKey: 'nav.customers',
        icon: Users,
        path: '/customers',
        quickLink: true,
        companyOnly: true,
      },
      {
        name: 'calendar',
        labelKey: 'nav.calendar',
        icon: CalendarDays,
        path: '/calendar',
        companyOnly: true,
      },
      {
        name: 'supply',
        labelKey: 'nav.supply',
        icon: PackageSearch,
        path: '/supply',
        companyOnly: true,
      },
      {
        name: 'archive',
        labelKey: 'nav.archive',
        icon: Archive,
        path: '/archive',
        companyOnly: true,
      },
      {
        name: 'brands',
        labelKey: 'nav.brands',
        icon: Tags,
        path: '/brands',
        companyOnly: true,
      },
      {
        name: 'catalog',
        labelKey: 'nav.catalog',
        icon: Library,
        path: '/catalog',
        companyOnly: true,
      },
      {
        name: 'settings',
        labelKey: 'nav.settings',
        icon: SlidersHorizontal,
        path: '/settings',
        companyOnly: true,
      },
    ],
  },
  {
    titleKey: 'nav.groups.subscription',
    items: [
      {
        name: 'packages',
        labelKey: 'nav.packages',
        icon: Package,
        path: '/packages',
        quickLink: true,
        companyOnly: true,
      },
      {
        name: 'payments',
        labelKey: 'nav.payments',
        icon: Receipt,
        path: '/payments',
        companyOnly: true,
      },
    ],
  },
  {
    titleKey: 'nav.groups.admin',
    items: [
      {
        name: 'admin-home',
        labelKey: 'nav.home',
        icon: LayoutDashboard,
        path: '/admin',
        adminOnly: true,
      },
      {
        name: 'admin-payments',
        labelKey: 'nav.adminPayments',
        icon: Banknote,
        path: '/admin/payments',
        adminOnly: true,
        badge: 'pendingPayments',
      },
      {
        name: 'admin-companies',
        labelKey: 'nav.adminCompanies',
        icon: Building2,
        path: '/admin/companies',
        adminOnly: true,
      },
      {
        name: 'admin-deletions',
        labelKey: 'nav.adminDeletions',
        icon: Trash2,
        path: '/admin/deletions',
        adminOnly: true,
        badge: 'pendingDeletions',
      },
      {
        name: 'admin-support',
        labelKey: 'nav.adminSupport',
        icon: MessagesSquare,
        path: '/admin/support',
        adminOnly: true,
        badge: 'waitingSupport',
      },
      {
        name: 'admin-announcements',
        labelKey: 'nav.adminAnnouncements',
        icon: Megaphone,
        path: '/admin/announcements',
        adminOnly: true,
      },
      {
        name: 'admin-logs',
        labelKey: 'nav.adminLogs',
        icon: ScrollText,
        path: '/admin/logs',
        adminOnly: true,
      },
      {
        name: 'admin-settings',
        labelKey: 'nav.adminSettings',
        icon: Settings,
        path: '/admin/settings',
        adminOnly: true,
      },
    ],
  },
  {
    titleKey: 'nav.groups.account',
    items: [
      { name: 'account', labelKey: 'nav.account', icon: UserRound, path: '/account' },
      {
        name: 'support',
        labelKey: 'nav.support',
        icon: LifeBuoy,
        path: '/support',
        companyOnly: true,
        badge: 'newReplies',
      },
    ],
  },
]

export const quickLinks: NavItem[] = navGroups.flatMap((g) => g.items.filter((i) => i.quickLink))
