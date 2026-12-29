import type { ComponentProps } from 'react';
import { useWindowDimensions } from 'react-native';

import { MaterialIcons } from './Icon';

/** Eylem → ikon: aynı eylem her ekranda aynı ikon. İkon her zaman yazının yanındadır. */
export const ACTION_ICONS = {
  call: 'call',
  whatsapp: 'chat',
  directions: 'directions',
  addPayment: 'payments',
  measure: 'straighten',
  quote: 'description',
  production: 'handyman',
  contract: 'draw',
  supplierOrder: 'send',
  delivery: 'event',
  newJob: 'assignment',
  addAppointment: 'event-available',
  markOrdered: 'shopping-cart',
  markInProduction: 'construction',
  markInShop: 'storefront',
  sync: 'sync',
  reminder: 'notifications',
  password: 'lock-reset',
  signOut: 'logout',
  reportPin: 'pin',
  pleatTypes: 'waves',
  variants: 'category',
  allowance: 'content-cut',
  account: 'person',
} as const satisfies Record<string, ComponentProps<typeof MaterialIcons>['name']>;

export type ActionName = keyof typeof ACTION_ICONS;

/** Bunun altındaki tablette, genişliği ekrana bağlı düğme ve sekmelere ikon konmaz: yazı kırpılır ya da satır kayar. */
const ROOMY_WIDTH = 1240;

export function useRoomForIcons(): boolean {
  return useWindowDimensions().width >= ROOMY_WIDTH;
}

/** Yazıyı tekrar eden süs ikonu: ekran okuyucuya okunmaz. */
export function ActionIcon({ action, size = 18, className }: { action: ActionName; size?: number; className: string }) {
  return (
    <MaterialIcons
      name={ACTION_ICONS[action]}
      size={size}
      className={className}
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    />
  );
}
