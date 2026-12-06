import { House, Package, Receipt, UserRound } from 'lucide-vue-next'
import type { Component } from 'vue'

export interface NavItem {
  name: string
  labelKey: string
  icon: Component
  path: string
  /** Üst çubukta hızlı bağlantı olarak da görünür. */
  quickLink?: boolean
}

export interface NavGroup {
  titleKey: string
  items: NavItem[]
}

// Yeni modül = ilgili gruba bir satır. Sol menü ve üst çubuk bu listeden türer.
export const navGroups: NavGroup[] = [
  {
    titleKey: 'nav.groups.general',
    items: [{ name: 'home', labelKey: 'nav.home', icon: House, path: '/', quickLink: true }],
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
      },
      { name: 'payments', labelKey: 'nav.payments', icon: Receipt, path: '/payments' },
    ],
  },
  {
    titleKey: 'nav.groups.account',
    items: [{ name: 'account', labelKey: 'nav.account', icon: UserRound, path: '/account' }],
  },
]

export const quickLinks: NavItem[] = navGroups.flatMap((g) => g.items.filter((i) => i.quickLink))
