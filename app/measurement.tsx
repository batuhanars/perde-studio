import { Redirect } from 'expo-router';

import { MeasurementScreen } from '../src/screens/measurement/MeasurementScreen';
import { useMeasurementStore } from '../src/store/measurementStore';

/**
 * Ölçü ekranı route'u (Sipariş Akışı Tur 1c-3, contract §8; Ölçü Modeli v2 Tur A, §3a).
 * Bu ekrana artık her zaman müşteri detayından `router.push('/measurement')`
 * ile gidiliyor (`CustomerDetailScreen.handleAddOrder`/`goToOrder`) —
 * sipariş seçimi `createOrder`/`selectOrder` tarafından PUSH'tan ÖNCE
 * kuruluyor, bu yüzden route bir `id` parametresi taşımıyor (isim seçimi
 * Tur 1b'nin eski notu "`app/order/[id].tsx` diye spekülasyon yapmıştı" —
 * gerçek ihtiyaç çıkmadı, parametrik bir yola gerek olmadı).
 *
 * **Navigasyon koruması** (contract §8: "seçili sipariş yokken ekran
 * açılmaz"). Hızlı Ölçü kalktığı için (Tur A) başka bir koşul kalmadı.
 *
 * **Seçili siparişi selector'da `.find()` ile ARAMAZ** (contract §7c-4'ün
 * dersi: `useSyncExternalStore` üstündeki Zustand, selector her çağrıda
 * yeni bir referans dönerse sonsuz render döngüsüne girer — `.filter()`
 * için yaşanmış, `.find()` de aynı ailenin riski taşır). `orders` ve
 * `selectedOrderId` STABİL alanlar olarak ayrı ayrı okunur, eşleştirme
 * render gövdesinde yapılır.
 */
export default function Measurement() {
  const orders = useMeasurementStore((state) => state.orders);
  const selectedOrderId = useMeasurementStore((state) => state.selectedOrderId);
  const selectedOrder = orders.find((order) => order.id === selectedOrderId);

  if (selectedOrder === undefined) {
    return <Redirect href="/customers" />;
  }

  return <MeasurementScreen />;
}
