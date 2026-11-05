import { ROW_CHEVRON_WIDTH } from '../../../components/shared/rowChevronStyle';

/**
 * Sipariş listesi tablosunun sütun genişlikleri (Sipariş Akışı Tur 1c-2,
 * contract §7b, §7c-2). Saf fonksiyon — `customerGridLayout.ts` /
 * `customerInfoLayout.ts` ile aynı gerekçe: RN'den habersiz, testle
 * doğrulanır.
 *
 * **Bu turun tuzağı, contract'ın kendi uyarısıyla (§7b, §7c-2/son madde):**
 * "Yerleşim `flexGrow`a ya da `flex-wrap`e bırakılmaz, ÖLÇÜLÜR." Aynı hata
 * ailesi (`computeCardWidth` §7a-4 madde 2, `customerInfoLayout.ts` §7b-3)
 * iki kez çıktı — burada baştan aynı kalıp: dört sütun SABİT genişlikte
 * (tasarımın kendi piksel değerleri, contract §7b: "130 130 130 1fr 190
 * 170", Tutar/170 çıkarılınca 130/130/130/1fr/190 kalıyor), yalnız "Özet"
 * sütunu `flexGrow`a değil ÖLÇÜLEN kapsayıcı genişliğinden HESAPLANAN bir
 * sabit genişliğe bırakılıyor.
 *
 * **Üçüncü tekrar, cihazda ölçüldü.** İlk sürüm `containerWidth`i (tablonun
 * DIŞ kapsayıcısından, `onLayout`) doğrudan sütun toplamına eşitliyordu —
 * ama her satır (`OrderTable`teki `px-[18px]`) kendi iç boşluğunu TAŞIYOR;
 * dış kapsayıcının kendisi paddingsiz. Sonuç: sütunlar satırın SOL iç
 * boşluğundan (18dp) başlayıp dış kapsayıcının TAM genişliği kadar
 * uzuyor — yani sağ kenardan 18dp TAŞIYOR. Taşan kısmı tablonun
 * `overflow-hidden`ı KIRPIYOR (`uiautomator`: 1280dp cihazda "Durum" sütunu
 * 190dp yerine 171dp ölçüldü, tam 18-19dp eksik). `customerInfoLayout.ts`
 * ve `customerGridLayout.ts`teki hata `flexGrow`un satırı doldurmasıydı;
 * burada satır zaten sabit genişliklerle dolduruluyordu ama iç boşluk hiç
 * DÜŞÜLMEMİŞTİ — aynı ailenin üçüncü, daha sinsi üyesi (kırpma görünüşte
 * "çalışıyor" gibi duruyordu, yalnız son sütunun son birkaç piksel'i
 * gidiyordu). Düzeltme: `ROW_HORIZONTAL_PADDING`in İKİ katı (sol + sağ)
 * hesaptan baştan düşülüyor — `customerInfoLayout.ts`teki
 * `shouldStackCustomerActions`in `ROW_GAP` gibi bilinen sabitleri açıkça
 * çıkarma kalıbının aynısı.
 */

/** Contract §7b: tasarımın altı sütunu "130 130 130 1fr 190 170" — ilk üçü. */
export const ORDER_NUMBER_COLUMN_WIDTH = 130;
export const ORDER_DATE_COLUMN_WIDTH = 130;
export const ORDER_ROOM_COLUMN_WIDTH = 130;
/** Tutar (170) çıkarılınca kalan tek sabit sütun — Durum. */
export const ORDER_STATUS_COLUMN_WIDTH = 190;

/**
 * ⋮ (Arşivle) sütunu — FAZ0'ın dokunma hedefi kuralı: 44pt (`TOUCH.rowMin`
 * ile aynı değer; Kalıcılık contract §6c). Elle piksel verilmez, buradan gelir.
 */
export const ORDER_MORE_COLUMN_WIDTH = 44;

/**
 * Özet sütununun altına inemeyeceği genişlik — contract'ta sayı yok, DEV
 * kararı. Kısa bir özet metninin ("— " ya da "N pencere") en azından tek
 * satırda okunabilir kalması için taban.
 */
export const ORDER_SUMMARY_MIN_WIDTH = 160;

/**
 * Başlık şeridi VE her satırın kendi yatay iç boşluğu (`OrderTable`teki
 * `px-[18px]`, contract §7b: "iç boşluk 12/18"). `containerWidth`
 * `onLayout`u bu iç boşluğu TAŞIMAYAN dış kapsayıcıdan geldiği için burada
 * açıkça düşülür — yoksa sütun toplamı satırın gerçek iç genişliğini aşar.
 */
export const ORDER_ROW_HORIZONTAL_PADDING = 18;

/** Satır sonu `›` sütunu (Teslim Revize AL2); `⋮`in solunda. Genişlik `rowChevronStyle.ts`ten. */
export const ORDER_CHEVRON_COLUMN_WIDTH = ROW_CHEVRON_WIDTH;

/** Özet metni ile Durum rozeti arasındaki aralık (Teslim Revize AL3b; aralık ölçeği `gap-4` = 16). Özet sütunu bu kadar daralır. */
export const ORDER_SUMMARY_GAP = 16;

const FIXED_COLUMNS_WIDTH =
  ORDER_NUMBER_COLUMN_WIDTH +
  ORDER_SUMMARY_GAP +
  ORDER_CHEVRON_COLUMN_WIDTH +
  ORDER_DATE_COLUMN_WIDTH +
  ORDER_ROOM_COLUMN_WIDTH +
  ORDER_STATUS_COLUMN_WIDTH +
  ORDER_MORE_COLUMN_WIDTH;

/**
 * "Özet" sütununun genişliğini kapsayıcının ÖLÇÜLEN genişliğinden hesaplar.
 * `containerWidth` ölçülmemişse (`0`, ilk render) ya da dört sabit sütuna
 * bile yer kalmayacak kadar darsa `ORDER_SUMMARY_MIN_WIDTH`e düşer —
 * `computeCardWidth`teki aynı savunma (`containerWidth <= 0` → taban değer).
 */
export function computeOrderSummaryColumnWidth(containerWidth: number): number {
  if (containerWidth <= 0) return ORDER_SUMMARY_MIN_WIDTH;

  const availableWidth = containerWidth - 2 * ORDER_ROW_HORIZONTAL_PADDING;
  const remaining = availableWidth - FIXED_COLUMNS_WIDTH;
  return Math.max(remaining, ORDER_SUMMARY_MIN_WIDTH);
}

/**
 * Arşiv arama sonuç satırı (Arşiv Arama A-c): Müşteri · Sipariş · Tarih ·
 * Eşleşme · Durum (+ ⋮, yalnız arşiv görünümünde). Sipariş no, Tarih, Durum
 * ve ⋮ sabit — dar ekranda KISALMAZ; kalan genişliği Müşteri ile Eşleşme
 * paylaşır (Müşteri payı `RESULT_CUSTOMER_SHARE`, taban genişlikler altına
 * inmez). `flexGrow` yok: sütunlar ölçülen kapsayıcıdan hesaplanır, aynı
 * gerekçe (yukarıdaki üç tekrar).
 */
export const RESULT_NUMBER_COLUMN_WIDTH = 100;
export const RESULT_DATE_COLUMN_WIDTH = 130;
export const RESULT_CUSTOMER_SHARE = 0.38;
export const RESULT_CUSTOMER_MIN_WIDTH = 100;
export const RESULT_MATCH_MIN_WIDTH = 120;

export interface ResultColumnWidths {
  customer: number;
  match: number;
}

export function computeResultColumnWidths(containerWidth: number, hasMoreColumn: boolean): ResultColumnWidths {
  const fixed =
    RESULT_NUMBER_COLUMN_WIDTH +
    RESULT_DATE_COLUMN_WIDTH +
    ORDER_STATUS_COLUMN_WIDTH +
    // Arşiv görünümünde satır dokunulmaz: `⋮` var, `›` yok. Aktif görünümde `›` var, `⋮` yok.
    (hasMoreColumn ? ORDER_MORE_COLUMN_WIDTH : ORDER_CHEVRON_COLUMN_WIDTH);
  const remaining = containerWidth <= 0 ? 0 : containerWidth - 2 * ORDER_ROW_HORIZONTAL_PADDING - fixed;
  const customer = Math.max(Math.round(remaining * RESULT_CUSTOMER_SHARE), RESULT_CUSTOMER_MIN_WIDTH);
  const match = Math.max(remaining - customer, RESULT_MATCH_MIN_WIDTH);
  return { customer, match };
}
