/**
 * Müşteri kartı ızgarasının sütun genişliğini hesaplar (contract §7a,
 * §7a-4 "Tur 1a-d" madde 2). Saf fonksiyon — geometri dosyalarıyla aynı
 * gerekçe (`keypadPosition.ts`, `actionMenuPosition.ts`): RN'den habersiz,
 * testle doğrulanır.
 *
 * **Kök neden (§7a-4 madde 2).** `TemplateCard`in `flex-1 basis-[150px]`
 * tekniği (sabit `basis` + `flexGrow:1` + `flex-wrap`) TemplatePicker'da
 * hep 5+ kart olduğu için hiç tek kalmıyordu; burada tek müşteri varken
 * `flexGrow:1` o TEK kartı satırın TAMAMINA (~1600dp) yayıyordu — tasarımın
 * "iki sütun, tek kart da bir sütun genişliğinde" kuralını ihlal ediyordu.
 * Düzeltme: kart genişliği `flexGrow`a bırakılmaz, kapsayıcının ÖLÇÜLEN
 * genişliğinden BURADA hesaplanıp her karta sabit `width` olarak verilir —
 * sütun sayısından bağımsız, kart sayısı 1 de olsa 2 de olsa aynı genişlik.
 *
 * @param containerWidth Işgrının ölçülen genişliği (dp). `onLayout` henüz
 *   ölçmediyse (`0`) `minCardWidth`e düşer — ilk karede sıfır genişlikli
 *   kart çökmesin diye (`clampWidth`teki aynı savunma).
 * @param minCardWidth Bir kartın altına inemeyeceği genişlik — dar ekranda
 *   tek sütuna inme eşiği de bu (contract'ta sayı yok, DEV kararı,
 *   `CustomerCard`teki eski `CARD_BASIS`in taşınmış hâli).
 * @param gap İki kart arasındaki yatay boşluk (contract "aralık 12").
 */
export function computeCardWidth(containerWidth: number, minCardWidth: number, gap: number): number {
  if (containerWidth <= 0) return minCardWidth;

  const twoColumnWidth = (containerWidth - gap) / 2;
  if (twoColumnWidth >= minCardWidth) return twoColumnWidth;

  // Dar ekran: iki sütun sığmıyor, tek sütuna iner (contract §7a) — kart
  // kapsayıcının tam genişliğini alır.
  return containerWidth;
}

/**
 * Bir kart satırındaki kart sayısı (Arama Hızı H2-c): `computeCardWidth`in
 * aynı eşiği — iki sütun sığıyorsa 2, sığmıyorsa ya da genişlik henüz
 * ölçülmediyse (`0`) 1. Liste satırlara bölündüğü için sütun sayısı açıkça gerekir.
 */
export function computeCardColumns(containerWidth: number, minCardWidth: number, gap: number): 1 | 2 {
  if (containerWidth <= 0) return 1;
  return (containerWidth - gap) / 2 >= minCardWidth ? 2 : 1;
}

/**
 * Bir kartın altına inemeyeceği genişlik (contract'ta sayı yok, DEV kararı —
 * `CustomerCard`in eski `CARD_BASIS`inin taşınmış hâli).
 */
export const MIN_CARD_WIDTH = 320;
