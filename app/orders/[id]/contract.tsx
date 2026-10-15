import { Redirect, useLocalSearchParams } from 'expo-router';

import { isOrderLocked, measurementRouteDecision } from '../../../src/domain/order';
import { ContractScreen } from '../../../src/screens/contract/ContractScreen';
import { useMeasurementStore } from '../../../src/store/measurementStore';

/**
 * Sözleşme route'u (Sözleşme + İmza S-e). `summary.tsx` ile aynı `id` doğrulama
 * kalıbı: sipariş yoksa ya da arşivliyse `/customers`e; sipariş kilitli değilse
 * (sözleşme yalnız kilitli siparişte) Sipariş Özeti'ne yönlendirilir.
 */
export default function Contract() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const orders = useMeasurementStore((state) => state.orders);

  if (measurementRouteDecision(orders, id) !== 'open') {
    return <Redirect href="/customers" />;
  }
  const order = orders.find((candidate) => candidate.id === id);
  if (order === undefined) return <Redirect href="/customers" />;
  if (!isOrderLocked(order)) return <Redirect href={`/orders/${order.id}/summary`} />;

  return <ContractScreen order={order} />;
}
