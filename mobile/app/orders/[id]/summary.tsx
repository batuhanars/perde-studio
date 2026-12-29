import { Redirect, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback } from 'react';

import { measurementRouteDecision } from '@shared/domain/order';
import { SHOWS_PHONE_LAYOUT } from '../../../src/lib/deviceLayout';
import { JobScreen } from '../../../src/screens/phone/job/JobScreen';
import { OrderSummaryScreen } from '../../../src/screens/summary/OrderSummaryScreen';
import { useMeasurementStore } from '../../../src/store/measurementStore';

/**
 * Sipariş Özeti route'u (Sipariş Özeti contract Ö6). `measurement.tsx` ile aynı
 * `id` doğrulama kalıbı: sipariş yoksa ya da arşivliyse `/customers`e
 * yönlendirilir. İşe girince ilk açılan ekran budur (2026-12-28, sahibi: her zaman önce özet, sonra ölçü).
 *
 * Sipariş burada seçilir ki düzenleme tutuşu alınsın / kimde olduğu görünsün. Yalnız ekran öne gelince bir kez:
 * altta başka işin ölçü ekranı açıksa o da kendi işini seçer, seçime bağlı bir etki ikisini sonsuza dek yarıştırırdı.
 */
export default function Summary() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const orders = useMeasurementStore((state) => state.orders);

  useFocusEffect(
    useCallback(() => {
      const store = useMeasurementStore.getState();
      if (measurementRouteDecision(store.orders, id) === 'open' && store.selectedOrderId !== id) store.selectOrder(id);
    }, [id])
  );

  // Telefonun iş sayfası arşivlenmiş işi de gösterir (yazan düğmeler kapalı); tablet listeye döner.
  const decision = measurementRouteDecision(orders, id);
  if (decision === 'missing' || (decision === 'archived' && !SHOWS_PHONE_LAYOUT)) {
    return <Redirect href="/customers" />;
  }
  const order = orders.find((candidate) => candidate.id === id);
  if (order === undefined) return <Redirect href="/customers" />;

  if (SHOWS_PHONE_LAYOUT) return <JobScreen key={order.id} order={order} />;

  return <OrderSummaryScreen order={order} />;
}
