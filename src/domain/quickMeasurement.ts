/**
 * Hızlı Ölçü'nün saf fonksiyonları (Sipariş Akışı Tur 2, contract
 * `SIPARIS_AKISI_CONTRACT.md` §10c). Bütün kurallar burada ve **testli** —
 * store yalnız çağırır, ekran hiçbir hesabı kendisi yapmaz.
 *
 * `./order`dan yalnız TİP alınır (`import type`). `order.ts` bu dosyadan
 * `paneCount`i (bir DEĞER, `orderSummary`in hızlı dalı için) içe aktarıyor;
 * tip-only içe aktarma derlemede tamamen SİLİNDİĞİ için bu dosya gerçek
 * çalışma zamanında `order.ts`i hiç `require` etmiyor — döngü yalnız tip
 * düzeyinde, çalışma zamanında değil.
 */
import { nextNumberedName } from '../lib/numberedName';
import { normalizeOptionalText } from '../lib/text';
import { totalWidth } from './measurement';
import type { QuickGroup, QuickPane } from './order';
import type { Measurement } from './types';

/**
 * Sıradaki "Grup N" adı (contract §10c/1). `Oda N`nin aynı kuralı
 * (FAZ0 §7b) — sayıdan değil var olan en büyük numaradan türetilir.
 * `nextNumberedName`e delege eder, ikinci bir kopya yazılmaz (DRY;
 * `measurementStore.ts`teki `nextRoomName` de aynı yere delege ediyor).
 */
export function nextGroupName(existingNames: readonly string[]): string {
  return nextNumberedName('Grup', existingNames);
}

/**
 * Grup adını normalize eder (contract §10c/2). Kenar boşlukları kırpılır;
 * boş/yalnız-boşluk girişte `null` döner — çağıran taraf (store'un
 * `renameQuickGroup`u) bu durumda MEVCUT adı korur, `normalizeRoomName`in
 * oda kuralıyla birebir aynı. `normalizeOptionalText`e delege eder (DRY,
 * `src/lib/text.ts`teki ortak yardımcı).
 */
export function normalizeGroupName(input: string): string | null {
  return normalizeOptionalText(input);
}

/**
 * Bir grubun gözlerinin toplam genişliği (contract §10c/3). **Herhangi bir
 * göz `null` ise toplam `null`** — eksik gözü atlayıp kalanları toplamak
 * pencerenin toplam genişliği diye yanlış bir sayı basar. Gözsüz grup
 * `null` döner, `0` değil.
 *
 * `totalWidth`in (F0-3, `measurement.ts`) sözleşmesi birebir aynı olduğu
 * için ONA delege edilir — ikinci bir toplama döngüsü yazılmaz (contract:
 * "`totalWidth` aynı sözleşmeyi karşılıyorsa yeniden kullanılır").
 */
export function groupTotalWidth(panes: readonly Pick<QuickPane, 'width'>[]): Measurement {
  return totalWidth(panes);
}

/**
 * Bütün grupların gözleri üzerinden TOPLAM genişlik (contract §10c/4,
 * "Otomatik Hesap" panelinin "Toplam genişlik"i). Aynı `null`-yayılma
 * kuralı; tüm gruplardaki gözler tek bir listede birleştirilip
 * `totalWidth`e verilir, ikinci bir toplama döngüsü yazılmaz.
 */
export function totalWidthAcrossGroups(groups: readonly Pick<QuickGroup, 'panes'>[]): Measurement {
  return totalWidth(groups.flatMap((group) => group.panes));
}

/**
 * Bütün gruplardaki göz SAYISI (contract §10c/5 — "Otomatik Hesap"
 * panelinin "Göz adedi"si VE `orderSummary`in hızlı dalının "N göz"ü, AYNI
 * fonksiyon, ikinci bir sayma yazılmaz). `null` genişlikli gözler DAHİL:
 * göz var, genişliği bilinmiyor demektir — sayılmaması gereken bir gözü
 * yok saymak olurdu.
 */
export function paneCount(groups: readonly Pick<QuickGroup, 'panes'>[]): number {
  return groups.reduce((count, group) => count + group.panes.length, 0);
}

/**
 * Hızlı Ölçü'nün eksik ölçü sayısı (contract §10c/6) — `roomMissing`in
 * (`missing.ts`) hızlı karşılığı: `null` genişlikli göz sayısı + gözü OLAN
 * ve `commonHeight === null` olan grup sayısı.
 *
 * **Gözsüz grup 0 sayılır** — `roomMissing`in "penceresiz oda 0" kuralının
 * aynısı: yeni açılmış boş bir grup "1 ölçü eksik" demez, henüz hiçbir göz
 * eklenmemiş bir grubun yüksekliğinin "eksik" olması anlamsızdır.
 */
export function quickMissingCount(
  groups: readonly Pick<QuickGroup, 'panes' | 'commonHeight'>[]
): number {
  let missing = 0;
  for (const group of groups) {
    missing += group.panes.filter((pane) => pane.width === null).length;
    if (group.panes.length > 0 && group.commonHeight === null) missing += 1;
  }
  return missing;
}
