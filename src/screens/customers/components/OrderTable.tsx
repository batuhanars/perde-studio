import { useState } from 'react';
import { type LayoutChangeEvent, Pressable, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { formatOrderDate, formatOrderNumber, orderSummary } from '../../../domain/order';
import type { Order } from '../../../domain/order';
import { OrderStatusBadge } from './OrderStatusBadge';
import {
  computeOrderSummaryColumnWidth,
  ORDER_DATE_COLUMN_WIDTH,
  ORDER_NUMBER_COLUMN_WIDTH,
  ORDER_ROOM_COLUMN_WIDTH,
  ORDER_STATUS_COLUMN_WIDTH,
} from './orderTableLayout';

interface OrderTableProps {
  orders: Order[];
  /** Bir satıra dokununca (contract §7b: "tamamı dokunulabilir → o siparişin ölçü ekranını açar"). */
  onPressOrder: (orderId: string) => void;
}

/**
 * Sipariş listesi tablosu (Sipariş Akışı Tur 1c-2, contract §7b). Sütunlar
 * **ÖLÇÜLÜR**, `flexGrow`/`flex-wrap`e bırakılmaz — bu ailenin hatası
 * (`computeCardWidth`, `customerInfoLayout.ts`) contract'ta iki kez kayıtlı,
 * üçüncüsü burada olmasın diye `orderTableLayout.ts`teki saf fonksiyon
 * kullanılıyor: dört sütun sabit genişlikte, "Özet" kapsayıcının ölçülen
 * genişliğinden HESAPLANAN bir sabit genişlik alıyor — `flexGrow` hiç yok.
 *
 * **"Tutar" sütunu YOK** (contract §2/1) — tasarımın altı sütunu beşe indi.
 * **Özet metni saf `orderSummary`den gelir**, burada elle birleştirilmez.
 */
export function OrderTable({ orders, onPressOrder }: OrderTableProps) {
  const [containerWidth, setContainerWidth] = useState(0);
  const summaryWidth = computeOrderSummaryColumnWidth(containerWidth);

  function handleLayout(event: LayoutChangeEvent) {
    setContainerWidth(event.nativeEvent.layout.width);
  }

  return (
    <View className="overflow-hidden rounded-[14px] border border-line-softer bg-white" onLayout={handleLayout}>
      <View className="flex-row border-b border-line-softer bg-surface-raised px-[18px] py-3">
        <AppText variant="label" className="font-sans-bold" style={{ width: ORDER_NUMBER_COLUMN_WIDTH }}>
          Sipariş
        </AppText>
        <AppText variant="label" className="font-sans-bold" style={{ width: ORDER_DATE_COLUMN_WIDTH }}>
          Tarih
        </AppText>
        <AppText variant="label" className="font-sans-bold" style={{ width: ORDER_ROOM_COLUMN_WIDTH }}>
          Oda
        </AppText>
        <AppText variant="label" className="font-sans-bold" style={{ width: summaryWidth }}>
          Özet
        </AppText>
        <AppText variant="label" className="font-sans-bold" style={{ width: ORDER_STATUS_COLUMN_WIDTH }}>
          Durum
        </AppText>
      </View>

      {orders.map((order) => (
        <Pressable
          key={order.id}
          onPress={() => onPressOrder(order.id)}
          accessibilityLabel={`Sipariş ${formatOrderNumber(order.number)}`}
          className="flex-row items-center border-b border-surface-alt px-[18px]"
          style={{ minHeight: 72, paddingVertical: 16 }}
        >
          <AppText
            variant="measurement"
            className="font-num-bold text-[21px] text-text"
            style={{ width: ORDER_NUMBER_COLUMN_WIDTH }}
          >
            {formatOrderNumber(order.number)}
          </AppText>
          <AppText
            variant="measurement"
            className="text-[20px] text-text-secondary"
            style={{ width: ORDER_DATE_COLUMN_WIDTH }}
          >
            {formatOrderDate(order.orderDate)}
          </AppText>
          <AppText
            variant="measurement"
            className="text-[20px] text-text-secondary"
            style={{ width: ORDER_ROOM_COLUMN_WIDTH }}
          >
            {/* Hızlıda "—" (contract §10g) — gruplar oda değildir, grup
                sayısını oda gibi göstermek ustaya yanlış bilgi verir. */}
            {order.mode === 'detailed' ? order.rooms.length : '—'}
          </AppText>
          <AppText
            variant="body"
            className="font-sans-medium text-[16px] text-text-muted"
            numberOfLines={1}
            style={{ width: summaryWidth }}
          >
            {orderSummary(order)}
          </AppText>
          <View style={{ width: ORDER_STATUS_COLUMN_WIDTH }}>
            <OrderStatusBadge status={order.status} />
          </View>
        </Pressable>
      ))}
    </View>
  );
}
