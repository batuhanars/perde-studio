import { normalizeOptionalText } from '@shared/lib/text';

/**
 * Serbest metin oda kodu girdisini temizler (F0-1: ustanın kendi kodu + serbest metin).
 *
 * Sözleşme:
 * - Kenar boşlukları kırpılır ("  S1 " → "S1").
 * - Kırpma sonrası boşsa `null` — boş oda kodu eklenmez.
 * - Başka hiçbir dönüşüm yapılmaz: usta ne yazdıysa o kalır (büyük/küçük harf,
 *   nokta gibi kısaltma işaretleri dokunulmadan korunur — "B.Ç.O" gibi).
 *
 * `normalizeOptionalText`e delege eder (Sipariş Akışı Tur 1a, DRY — bkz. o
 * dosyanın JSDoc'u). Davranış DEĞİŞMEDİ, mevcut testler aynen geçerli.
 */
export function normalizeRoomName(input: string): string | null {
  return normalizeOptionalText(input);
}
