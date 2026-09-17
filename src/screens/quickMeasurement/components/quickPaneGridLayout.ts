/**
 * Göz ızgarasının sütun sayısını ve hücre genişliğini hesaplar (Sipariş
 * Akışı Tur 2d, contract §10f). Saf fonksiyon — `orderTableLayout.ts` /
 * `customerInfoLayout.ts` ile aynı gerekçe: RN'den habersiz, testle
 * doğrulanır.
 *
 * **Sütun sayısı sabit 8 DEĞİL, ölçülür** (CLAUDE.md kural 7 + §7b-4 hata
 * ailesi: `computeCardWidth` / `shouldStackCustomerActions` /
 * `computeOrderSummaryColumnWidth` üçü de "yerleşim ölçülür, `flexGrow`a
 * bırakılmaz" dersini taşıyor, dördüncüsü burada). `width` çağıranın
 * **kartın iç boşluğu ve kenarı zaten düşülmüş** genişliği vermesi
 * beklenir (contract: "kartın yatay iç boşluğu ve kenarı açıkça düşülür") —
 * bu fonksiyon kendi başına bir padding çıkarmaz, `QuickGroupCard` ızgara
 * `onLayout`ını PADDING'İN İÇİNDEKİ sarmalayıcıya bağlayarak bu dersi
 * uyguluyor (§8b'nin "dış kapsayıcı paddingsiz" tuzağına düşmemek için).
 */

/** Tasarımın referans hücre genişliği (contract §10f: "8 sütunluk hücre ≈ 113dp"). */
export const PANE_CELL_REFERENCE_WIDTH = 113;

/** Hücreler arası boşluk (contract §10f: "aralık 8"). */
export const PANE_CELL_GAP = 8;

/** Bir satırın inebileceği en az sütun sayısı — contract'ın kendi formülü. */
export const PANE_GRID_MIN_COLUMNS = 4;

/**
 * @param width Kartın ızgaraya ayırdığı ÖLÇÜLEN iç genişlik (dp) — iç
 *   boşluk/kenar zaten düşülmüş. Ölçülmemişse (`0` ya da negatif) taban
 *   sütun sayısına düşer.
 */
export function computePaneGridColumns(width: number): number {
  if (width <= 0) return PANE_GRID_MIN_COLUMNS;
  const columns = Math.floor((width + PANE_CELL_GAP) / (PANE_CELL_REFERENCE_WIDTH + PANE_CELL_GAP));
  return Math.max(PANE_GRID_MIN_COLUMNS, columns);
}

/**
 * Bir hücrenin genişliğini, sütun sayısı ve aralıklar düşüldükten sonra
 * kalan alanı sütunlara eşit bölerek hesaplar.
 */
export function computePaneCellWidth(width: number, columns: number): number {
  if (columns <= 0) return 0;
  return (width - PANE_CELL_GAP * (columns - 1)) / columns;
}
