import { House, UserRound } from 'lucide-vue-next'
import type { Component } from 'vue'

export interface NavItem {
  name: string
  labelKey: string
  icon: Component
  path: string
}

export const navItems: NavItem[] = [
  { name: 'home', labelKey: 'nav.home', icon: House, path: '/' },
  { name: 'account', labelKey: 'nav.account', icon: UserRound, path: '/account' },
]
