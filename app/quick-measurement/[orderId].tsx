import { Redirect, useLocalSearchParams } from 'expo-router';

import { QuickMeasurementScreen } from '../../src/screens/quickMeasurement/QuickMeasurementScreen';
import { useMeasurementStore } from '../../src/store/measurementStore';

/**
 * Hızlı Ölçü route'u (Sipariş Akışı Tur 2d, contract §10d). Tur 2c'de bu
 * dosya yalnız koruma kuralını uygulayan boş bir yer tutucuydu; şimdi gerçek
 * ekranı giydiriyor — route ve koruma mantığı DEĞİŞMEDİ.
 *
 * **Koruma:** sipariş yok ya da `mode !== 'quick'` → `/customers` (contract
 * §10d). `/measurement`in aksine bu ekran doğrudan `QuickOrder` alır (bkz.
 * `QuickMeasurementScreen`in JSDoc'u) — koruma geçtiği an `order.mode` zaten
 * `'quick'` olarak daraltılmış oluyor, ekrana ayrıca dar bir tip geçmeye
 * gerek yok.
 *
 * `state.orders` STABİL okunur, `.find()` render gövdesinde yapılır (contract
 * §7c-4'ün sonsuz render dersi).
 */
export default function QuickMeasurement() {
  const { orderId } = useLocalSearchParams<{ orderId: string }>();
  const orders = useMeasurementStore((state) => state.orders);
  const order = orders.find((candidate) => candidate.id === orderId);

  if (order === undefined || order.mode !== 'quick') {
    return <Redirect href="/customers" />;
  }

  return <QuickMeasurementScreen order={order} />;
}
