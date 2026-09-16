import { useEffect } from 'react';

import { useMeasurementStore } from '../../store/measurementStore';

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

/** `useMeasurementStore.getState().createOrder`ın geçici müşteri referansı — bkz. `useEnsureDemoOrderSelected`. */
const DEMO_CUSTOMER_ID = 'demo-customer';

/**
 * GEÇİCİ köprü (Sipariş Akışı Tur 1c-1, contract §6/§8). `measurementStore`
 * artık odaları siparişin altında tutuyor — `addRoom` seçili sipariş yokken
 * no-op'tur (contract §8: "seçili sipariş yokken ekran açılmaz"). Ölçü
 * ekranının kendisi (1c-3'e kadar) hiçbir siparişe henüz BAĞLANMADIĞI için,
 * `perdeapp://measurement` derin bağlantısı (PM'in duman testi yolu) sipariş
 * bağlamı olmadan tamamen işlevsiz kalırdı — oda eklenemez, ölçü girilemezdi.
 *
 * Bu kanca yalnız o boşluğu dolduruyor: ekran ilk açıldığında zaten seçili
 * bir sipariş yoksa (ya da hiç sipariş yoksa) BİR KEZ geçici bir sipariş
 * oluşturup seçer; varsa dokunmaz. Gerçek sipariş bağlamı (müşteri detayından
 * "+ Yeni Sipariş", route param) Tur 1c-3'ün işi — o gelince bu kanca ve
 * `demoOrderContext.customerName` birlikte kalkacak (aynı JSDoc'un üstteki
 * notu, artık ikisi için de geçerli).
 */
export function useEnsureDemoOrderSelected(): void {
  useEffect(() => {
    const { orders, selectedOrderId, createOrder, selectOrder } = useMeasurementStore.getState();
    if (selectedOrderId !== null) return;
    if (orders.length > 0) {
      selectOrder(orders[0].id);
      return;
    }
    createOrder(DEMO_CUSTOMER_ID);
  }, []);
}
