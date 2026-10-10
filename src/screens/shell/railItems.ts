/**
 * Sol menünün gezinme öğeleri (Fiyat contract §5a). Sıra: Müşteriler ·
 * Kumaş Kataloğu · Ayarlar; Yedekleme satırı gezinme değil, rail kendisi çizer.
 */
export type RailItemKey = 'customers' | 'catalog' | 'settings';

export interface RailItem {
  key: RailItemKey;
  label: string;
  /** Gezinilecek adres (route grubu `(shell)` URL'e girmez). */
  href: '/customers' | '/catalog' | '/settings';
}

export const RAIL_ITEMS: readonly RailItem[] = [
  { key: 'customers', label: 'Müşteriler', href: '/customers' },
  { key: 'catalog', label: 'Kumaş Kataloğu', href: '/catalog' },
  { key: 'settings', label: 'Ayarlar', href: '/settings' },
];

/**
 * `usePathname()` çıktısından aktif menü öğesi. Müşteri detayı
 * (`/customers/abc`) "Müşteriler"in altındadır. Menüdeki hiçbir bölüme
 * ait olmayan adreste `null` (rail yine de çizilir, hiçbir öğe vurgulanmaz).
 */
export function activeRailItem(pathname: string): RailItemKey | null {
  const segment = pathname.split('/').filter((part) => part !== '')[0];
  const match = RAIL_ITEMS.find((item) => item.href === `/${segment}`);
  return match === undefined ? null : match.key;
}
