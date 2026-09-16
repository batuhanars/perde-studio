import { Redirect } from 'expo-router';

import { canOpenMeasurementScreen } from '../src/domain/order';
import { MeasurementScreen } from '../src/screens/measurement/MeasurementScreen';
import { useMeasurementStore } from '../src/store/measurementStore';

/**
 * Ölçü ekranı route'u (Sipariş Akışı Tur 1c-3, contract §8). Bu ekrana
 * artık her zaman müşteri detayından `router.push('/measurement')` ile
 * gidiliyor (`CustomerDetailScreen.handleAddOrder`/`goToOrder`) — sipariş
 * seçimi `createOrder`/`selectOrder` tarafından PUSH'tan ÖNCE kuruluyor,
 * bu yüzden route bir `id` parametresi taşımıyor (isim seçimi Tur 1b'nin
 * eski notu "`app/order/[id].tsx` diye spekülasyon yapmıştı" — gerçek ihtiyaç
 * çıkmadı, parametrik bir yola gerek olmadı).
 *
 * **Navigasyon koruması** (contract §8: "seçili sipariş yokken ekran
 * açılmaz"). Kural kafadan yazılmıyor — 1c-1'in hazırladığı saf
 * `canOpenMeasurementScreen()` (`src/domain/order.ts`) kullanılıyor. Koruma
 * en çok Faz 0'dan kalma deep-link duman testini (`perdeapp://measurement`,
 * `demoOrderContext`in eskiden doldurduğu boşluk) etkiliyor: o köprü Tur
 * 1c-3'te kalktığı için artık böyle bir deep link, seçili sipariş yoksa,
 * müşteri listesine yönlendiriliyor — bitiş çizgisi gerçek akıştan
 * (müşteri → sipariş → ölçü) geçtiği için bu davranış değişikliği kabul
 * edilebilir (PM'in duman testi yöntemi artık gerçek akışla değiştirildi).
 */
export default function Measurement() {
  const selectedOrderId = useMeasurementStore((state) => state.selectedOrderId);

  if (!canOpenMeasurementScreen(selectedOrderId)) {
    return <Redirect href="/customers" />;
  }

  return <MeasurementScreen />;
}
