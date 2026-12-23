import { Redirect, useLocalSearchParams } from 'expo-router';

import { measurementRouteDecision } from '@shared/domain/order';
import { OrderSummaryScreen } from '../../../src/screens/summary/OrderSummaryScreen';
import { useMeasurementStore } from '../../../src/store/measurementStore';

/**
 * Sipariş Özeti route'u (Sipariş Özeti contract Ö6). `measurement.tsx` ile aynı
 * `id` doğrulama kalıbı: sipariş yoksa ya da arşivliyse `/customers`e
 * yönlendirilir. Özet siparişi `id`den kendisi okur, `selectOrder` gerekmez
 * (hiçbir şey seçili oda/pencere durumuna bağlı değil).
 */
export default function Summary() {
  const { id, from } = useLocalSearchParams<{ id: string; from?: string }>();
  const orders = useMeasurementStore((state) => state.orders);

  if (measurementRouteDecision(orders, id) !== 'open') {
    return <Redirect href="/customers" />;
  }
  const order = orders.find((candidate) => candidate.id === id);
  if (order === undefined) return <Redirect href="/customers" />;

  return <OrderSummaryScreen order={order} openedFromList={from === 'supply'} />;
}
