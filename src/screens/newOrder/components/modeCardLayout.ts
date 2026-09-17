/**
 * Mod seçimi kartlarının genişliğini hesaplar (Sipariş Akışı Tur 2c, contract
 * §10e). Saf fonksiyon — `customerGridLayout.ts`teki `computeCardWidth` ile
 * aynı aile (RN'den habersiz, testle doğrulanır) ama farkı: burada her zaman
 * TAM İKİ kart var (mod sayısı sabit), tek sütuna inme diye bir hâl yok —
 * yalnız "sığmıyorsa daralır" (contract §10e: "iki kart + aralık + iç boşluk
 * sığmıyorsa kart daralır").
 *
 * `MODE_CARD_MAX_WIDTH` contract'ın kendi sayısı (400, 1366 çerçevesinde).
 * Üst sınır olmadan çok geniş bir tablette kartlar orantısız büyürdü — bu üst
 * sınır contract'ta yazılı değil ama `LAYOUT` sabitlerindeki her `max`la aynı
 * gerekçe (DEV kararı, PM farklı isterse tek satır değişir).
 */

/** İki kart arasındaki boşluk (contract §10e: "aralık 24"). */
export const MODE_CARD_GAP = 24;

/** Tasarımın referans genişliği (contract §10e: "genişlik tasarımda 400"). */
export const MODE_CARD_MAX_WIDTH = 400;

/**
 * Kartın altına inemeyeceği taban genişlik — contract'ta sayı yok, DEV
 * kararı. Kart içeriği (görsel alan + başlık + açıklama + düğme) bunun
 * altında sıkışıp okunmaz hâle gelir.
 */
export const MODE_CARD_MIN_WIDTH = 260;

/**
 * @param containerWidth Gövdenin ölçülen genişliği (dp) — iki kartın+aralığın
 *   sığması gereken alan. `onLayout` henüz ölçmediyse (`0`) `MODE_CARD_MIN_WIDTH`e
 *   düşer (`computeCardWidth`teki aynı savunma).
 */
export function computeModeCardWidth(containerWidth: number): number {
  if (containerWidth <= 0) return MODE_CARD_MIN_WIDTH;

  const twoCardWidth = (containerWidth - MODE_CARD_GAP) / 2;
  return Math.min(Math.max(twoCardWidth, MODE_CARD_MIN_WIDTH), MODE_CARD_MAX_WIDTH);
}
