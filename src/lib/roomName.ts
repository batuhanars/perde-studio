/**
 * Serbest metin oda kodu girdisini temizler (F0-1: ustanın kendi kodu + serbest metin).
 *
 * Sözleşme:
 * - Kenar boşlukları kırpılır ("  S1 " → "S1").
 * - Kırpma sonrası boşsa `null` — boş oda kodu eklenmez.
 * - Başka hiçbir dönüşüm yapılmaz: usta ne yazdıysa o kalır (büyük/küçük harf,
 *   nokta gibi kısaltma işaretleri dokunulmadan korunur — "B.Ç.O" gibi).
 */
export function normalizeRoomName(input: string): string | null {
  const clean = input.trim();
  return clean === '' ? null : clean;
}
