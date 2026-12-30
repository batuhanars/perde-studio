/**
 * Sol menünün gezinme öğeleri (Fiyat contract §5a). Sıra: Müşteriler · Takvim · Ürün Takibi (UT3) ·
 * Katalog · Tedarikçiler (TT1) · Arşiv · Rapor (Teslim Revize BL) · Ayarlar (Teslim D-c); Yedekleme satırı gezinme değil, rail kendisi çizer.
 */
export type RailItemKey = 'customers' | 'calendar' | 'supply' | 'catalog' | 'suppliers' | 'archive' | 'report' | 'settings';

export interface RailItem {
  key: RailItemKey;
  label: string;
  /** Gezinilecek adres (route grubu `(shell)` URL'e girmez). */
  href: '/customers' | '/calendar' | '/supply' | '/catalog' | '/suppliers' | '/archive' | '/report' | '/settings';
}

export const RAIL_ITEMS: readonly RailItem[] = [
  { key: 'customers', label: 'Müşteriler', href: '/customers' },
  { key: 'calendar', label: 'Takvim', href: '/calendar' },
  { key: 'supply', label: 'Ürün Takibi', href: '/supply' },
  { key: 'catalog', label: 'Katalog', href: '/catalog' },
  { key: 'suppliers', label: 'Tedarikçiler', href: '/suppliers' },
  { key: 'archive', label: 'Arşiv', href: '/archive' },
  { key: 'report', label: 'Rapor', href: '/report' },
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

/**
 * Rail öğesine basınca ne yapılır (Fiyat contract P3 madde 3): üst düzey menü
 * değiştirmek yığını SIFIRLAR — kataloğa detaydan geçip geri basınca müşteri
 * detayına dönülmesin. Zaten o adresteyse `null` (no-op). Aksi halde önce
 * yığın boşaltılır (`dismissAll`), sonra hedef ilk ekranın yerine yazılır
 * (`replace`); çağıran `canDismiss` ise yalnız yığında geri gidilecek ekran varken `dismissAll` çağırır.
 */
export function railNavigationTarget(pathname: string, item: Pick<RailItem, 'href'>): RailItem['href'] | null {
  const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  return normalized === item.href ? null : item.href;
}
