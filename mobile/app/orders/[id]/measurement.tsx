import { Redirect, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';

import { measurementRouteDecision } from '@shared/domain/order';
import { SHOWS_PHONE_LAYOUT } from '../../../src/lib/deviceLayout';
import { PhoneMeasureRoute } from '../../../src/screens/phone/measure/PhoneMeasureRoute';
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
  const { id, from, window, product } = useLocalSearchParams<{ id: string; from?: string; window?: string; product?: string }>();
  const orders = useMeasurementStore((state) => state.orders);
  const selectedOrderId = useMeasurementStore((state) => state.selectedOrderId);
  const selectOrder = useMeasurementStore((state) => state.selectOrder);

  const decision = measurementRouteDecision(orders, id);
  // Telefonda seçimi `PhoneMeasureRoute` yapar (yalnız ekran öndeyken).
  const needsSelect = !SHOWS_PHONE_LAYOUT && decision === 'open' && selectedOrderId !== id;

  useEffect(() => {
    if (needsSelect) selectOrder(id);
  }, [needsSelect, id, selectOrder]);

  if (decision !== 'open') {
    return <Redirect href="/customers" />;
  }
  if (SHOWS_PHONE_LAYOUT) {
    return <PhoneMeasureRoute id={id} fromSummary={from === 'summary'} focusWindowId={window} focusProductId={product} />;
  }
  if (needsSelect) {
    return null;
  }

  return <MeasurementScreen openedFromSummary={from === 'summary'} />;
}
