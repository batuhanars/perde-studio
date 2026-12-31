import type { ComponentProps } from 'react';

import type { MaterialIcons } from '../../components/ui/Icon';

export type PhoneTab = 'today' | 'jobs' | 'calendar' | 'supply' | 'report';

export const TODAY_HREF = '/today';
export const NOTIFICATIONS_HREF = '/notifications';

export interface PhoneTabItem {
  key: PhoneTab;
  label: string;
  icon: ComponentProps<typeof MaterialIcons>['name'];
  href: string;
}

export const PHONE_TABS: readonly PhoneTabItem[] = [
  { key: 'today', label: 'Bugün', icon: 'today', href: TODAY_HREF },
  { key: 'jobs', label: 'İşler', icon: 'assignment', href: '/customers' },
  { key: 'calendar', label: 'Takvim', icon: 'calendar-month', href: '/calendar' },
  { key: 'supply', label: 'Ürünler', icon: 'inventory-2', href: '/supply' },
  { key: 'report', label: 'Rapor', icon: 'bar-chart', href: '/report' },
];

export const SETTINGS_HREF = '/settings';

/** Ayarlar, Katalog ve Arşiv (alt sayfalarıyla) sekme çubuğu olmadan açılır. */
export function hidesTabBar(pathname: string): boolean {
  return pathname === '/catalog' || pathname === '/archive' || pathname === SETTINGS_HREF || pathname.startsWith(`${SETTINGS_HREF}/`);
}

/** Sekme olmayan sayfada `null`. */
export function activePhoneTab(pathname: string): PhoneTab | null {
  return PHONE_TABS.find((item) => item.href === pathname)?.key ?? null;
}

/** Android geri tuşunun döneceği adres; `null` = kabuk karışmaz. */
export function phoneBackTarget(active: PhoneTab | null): string | null {
  return active === null || active === 'today' ? null : TODAY_HREF;
}
