/**
 * GEÇİCİ — üst bardaki temsili sipariş bağlamı (G10d, contract §7m).
 *
 * Sahibi ilk turda "düzenlenebilir dosya adı" istedi, aynı gün düzeltti:
 * "ölçü ekranında sipariş oluşmaz, o başka ekranın işi; temsili başlık
 * yazdıralım." Üst bar bu yüzden **salt okunur ve temsili** — gerçek bir
 * müşteri kaydı değil, tasarımın kendi örneği (`Perde Olcu Ekrani.dc.html`
 * satır 41: "Kazım Yıldırım").
 *
 * Sipariş akışı ekranları geldiğinde (contract §7n) bu sabit kalkacak,
 * üst bar gerçek siparişe bağlanacak. O güne kadar `MeasurementScreen`
 * dışında hiçbir yerden import edilmez ve **store'a girmez** — Faz 0'da
 * müşteri/sipariş kaydı yok (kural: "Faz 0'da OLMAYACAK: müşteri kaydı").
 */
export const demoOrderContext = {
  customerName: 'Kazım Yıldırım',
} as const;
