import { Redirect, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';

import { measurementRouteDecision } from '@shared/domain/order';
import { MeasurementScreen } from '../../../src/screens/measurement/MeasurementScreen';
import { useMeasurementStore } from '../../../src/store/measurementStore';

/**
 * Ölçü ekranı route'u (Kalıcılık contract §6b; Sipariş Akışı §8c borcunun
 * ödemesi). Route kendi `id` param'ını okur: derin bağlantı ya da yeniden
 * açılış doğru siparişi getirir, elle restore mantığı yok.
 *
 * Sipariş yoksa ya da arşivliyse `/customers`e yönlendirilir; `id` doğrulanmadan
 * store'a verilmez. `selectedOrderId !== id` ise `useEffect` içinde
 * `selectOrder(id)` çağrılır ve eşitlenene kadar `null` render edilir (bir kare;
 * render sırasında store'a yazılmaz).
 *
 * `orders` ve `selectedOrderId` stabil alanlar olarak ayrı okunur, eşleştirme
 * render gövdesinde yapılır (selector içinde `.find()` yok, bkz. contract §7c-4).
 */
export default function Measurement() {
  const { id, from } = useLocalSearchParams<{ id: string; from?: string }>();
  const orders = useMeasurementStore((state) => state.orders);
  const selectedOrderId = useMeasurementStore((state) => state.selectedOrderId);
  const selectOrder = useMeasurementStore((state) => state.selectOrder);

  const decision = measurementRouteDecision(orders, id);
  const needsSelect = decision === 'open' && selectedOrderId !== id;

  useEffect(() => {
    if (needsSelect) selectOrder(id);
  }, [needsSelect, id, selectOrder]);

  if (decision !== 'open') {
    return <Redirect href="/customers" />;
  }
  if (needsSelect) {
    return null;
  }

  return <MeasurementScreen openedFromSummary={from === 'summary'} />;
}
