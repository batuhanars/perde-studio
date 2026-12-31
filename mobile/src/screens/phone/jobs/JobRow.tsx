import { Pressable, View } from 'react-native';

import { formatOrderDate, formatOrderNumber, orderSummary, type Order } from '@shared/domain/order';
import { balanceView, orderMoney } from '@shared/domain/orderSummary';
import { formatMoney } from '@shared/domain/pricing';
import { jobBalance } from '@shared/domain/report';
import { AppText } from '../../../components/ui/AppText';
import { OrderStatusBadge } from '../../customers/components/OrderStatusBadge';

interface JobRowProps {
  order: Order;
  /** Verilmezse (müşterinin kendi sayfası) başlık iş numarasıdır. */
  customerName?: string;
  onPress: () => void;
}

/** İş satırı: müşteri, iş no, tarih, durum; tamamlanmışta kalan tutar ya da "Ödendi". */
export function JobRow({ order, customerName, onPress }: JobRowProps) {
  const balance = jobBalance(order);
  // Fiyatsız ve fazla ödemede ortak gösterim (BO §3).
  const view = balance === null || balance.kind === 'paid' || balance.kind === 'remaining' ? null : balanceView(orderMoney(order));
  const jobLabel = `İş ${formatOrderNumber(order.number)}`;
  const date = formatOrderDate(order.orderDate);
  const summary = order.rooms.length === 0 ? date : `${date} · ${orderSummary(order)}`;
  const details = customerName === undefined ? summary : `${jobLabel} · ${date}`;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" className="gap-2 rounded-xl border border-line bg-white p-3.5">
      <View className="flex-row items-start gap-2">
        <AppText numberOfLines={1} className="flex-1 font-sans-bold text-[17px]">
          {customerName ?? jobLabel}
        </AppText>
        <OrderStatusBadge order={order} />
      </View>
      <View className="flex-row items-center justify-between gap-2">
        <AppText className="shrink font-sans-medium text-[14px] text-text-muted">
          {details}
        </AppText>
        {balance !== null && (
          <AppText className="font-num-semibold text-[17px]">
            {view !== null ? `${view.label} ${view.value}`.trim() : balance.kind === 'paid' ? 'Ödendi' : `${formatMoney(balance.amount)} kaldı`}
          </AppText>
        )}
      </View>
      {view?.note ? <AppText className="text-right font-sans-medium text-[14px] text-text-muted">{view.note}</AppText> : null}
    </Pressable>
  );
}
