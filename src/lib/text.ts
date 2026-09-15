/**
 * Kenar boşluklarını kırpar; kırpma sonrası boşsa `null` döner.
 *
 * Ortak yardımcı (Sipariş Akışı Tur 1a). Aynı "kırp, boşsa null" kuralı
 * hem oda adında (`lib/roomName.ts`) hem müşteri alanlarının üçünde de
 * (ad/telefon/adres, `store/customerStore.ts`) tekrarlanıyordu — dört
 * kullanım, Rule of Three'yi geçti, tek yere çıkarıldı. `normalizeRoomName`
 * artık buna delege ediyor; davranış değişmedi.
 */
export function normalizeOptionalText(input: string): string | null {
  const trimmed = input.trim();
  return trimmed === '' ? null : trimmed;
}
