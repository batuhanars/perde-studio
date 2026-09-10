import type { GenislikParcasi, Olcu } from './types';

/**
 * Metni ölçüye çevirir. Ham `Number()` çağrısının tek meşru alternatifi budur;
 * kod tabanında başka yerde `Number(...)` ile ölçü ayrıştırılmaz (isterler §7.4).
 *
 * Neden: Türkçe ondalık ayracı virgül ve tuş takımında virgül tuşu var.
 * `Number("5,60")` JavaScript'te **NaN** döner. NaN sessizce yayılır, toplamı
 * bozar ve ekranda "NaN" olarak görünür.
 *
 * Sözleşme:
 * - Girdi: kullanıcının tuş takımıyla ürettiği ham metin.
 * - Çıktı: santim cinsinden sayı, ya da `null`.
 * - **Asla `NaN` döndürmez.** Ayrıştırılamayan her girdi `null`'dur.
 * - Boş / yalnız boşluk / yalnız ayraç → `null` (ölçü girilmedi, `0` değil).
 * - Negatif değer ölçü değildir → `null`.
 */
export function parseNum(girdi: string): Olcu {
  const temiz = girdi.trim().replace(',', '.');

  if (temiz === '' || temiz === '.') return null;

  // Yalnız [rakam] veya [rakam].[rakam] kabul edilir. Bu kontrol olmadan
  // Number() "0x1f", "1e3", "Infinity" gibi girdileri sessizce sayıya çevirir;
  // tuş takımından bunlar gelmez ama fonksiyon tuş takımına özel değil.
  if (!/^\d+(\.\d+)?$/.test(temiz)) return null;

  const sayi = Number(temiz);
  return Number.isFinite(sayi) ? sayi : null;
}

/**
 * Genişlik parçalarının toplamı (F0-3). Toplam **saklanmaz, türetilir** —
 * kağıttaki parantez içi sayı hesaplanan değerdir (isterler §5).
 *
 * Sözleşme:
 * - Parçalardan **herhangi biri** `null` ise toplam `null`'dur.
 *   Gerekçe: eksik parçayı atlayıp kalanları toplamak, ekrana pencerenin
 *   toplam genişliği diye **yanlış bir sayı** basar. `null` → ekranda `?`.
 *   Kaç ölçünün eksik olduğunu kullanıcıya F0-11 özeti söyler.
 * - Boş parça listesi → `null` (henüz pencere kurulmamış, toplam `0` değil).
 */
export function toplamGenislik(parcalar: readonly GenislikParcasi[]): Olcu {
  if (parcalar.length === 0) return null;

  let toplam = 0;
  for (const parca of parcalar) {
    if (parca.genislik === null) return null;
    toplam += parca.genislik;
  }
  return toplam;
}

/** Tuş takımının tuttuğu giriş durumu (tasarımdaki `{a, op, b}` modeli). */
export interface TusGirisi {
  /** Birinci terim, ham metin. */
  a: string;
  /** Satır içi toplama işareti; yoksa `null`. */
  op: '+' | null;
  /** İkinci terim, ham metin. */
  b: string;
}

/**
 * Satır içi toplama (F0-7): "180 artı 5 pay" → 185.
 *
 * Sözleşme:
 * - `op` yoksa sonuç `parseNum(a)`.
 * - `op` var ama `b` henüz boşsa sonuç `parseNum(a)` — usta "180+" yazıp
 *   Tamam'a bastıysa niyeti 180'dir, ölçüyü silmek değil.
 * - Terimlerden biri ayrıştırılamıyorsa sonuç `null`.
 */
export function hesaplaTusGirisi(giris: TusGirisi): Olcu {
  const a = parseNum(giris.a);

  if (giris.op === null) return a;
  if (giris.b.trim() === '') return a;

  const b = parseNum(giris.b);
  if (a === null || b === null) return null;

  return a + b;
}
