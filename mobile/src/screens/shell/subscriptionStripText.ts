/**
 * Yönetici uyarı şeridinin metni (Kimlik K2, contract §7.4). `daysLeft` 0..6;
 * metin harfiyen contract'tan (kural 6: link, numara, fiyat yok).
 */
export function subscriptionStripText(daysLeft: number): string {
  if (daysLeft <= 0) return 'Aboneliğiniz bugün bitiyor. Sistem yöneticinizle görüşün.';
  return `Aboneliğiniz ${daysLeft} gün sonra bitiyor. Sistem yöneticinizle görüşün.`;
}
