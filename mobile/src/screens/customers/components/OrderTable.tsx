import { useRef, useState } from 'react';
import { type LayoutChangeEvent, Pressable, View } from 'react-native';

import { ActionMenu } from '../../../components/shared/ActionMenu';
import type { Rect } from '../../../components/shared/keypadPosition';
import { RowChevron, RowChevronSpacer } from '../../../components/shared/RowChevron';
import { ROW_PRESSED_CLASS } from '../../../components/shared/rowChevronStyle';
import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import { useAccountReadOnly } from '../../../store/authStore';
import { formatOrderDate, formatOrderNumber, orderSummary } from '../../../domain/order';
import type { Order } from '../../../domain/order';
import { OrderStatusBadge } from './OrderStatusBadge';
import {
  computeOrderSummaryColumnWidth,
  ORDER_MORE_COLUMN_WIDTH,
  ORDER_SUMMARY_GAP,
  ORDER_DATE_COLUMN_WIDTH,
  ORDER_NUMBER_COLUMN_WIDTH,
  ORDER_ROOM_COLUMN_WIDTH,
  ORDER_STATUS_COLUMN_WIDTH,
} from './orderTableLayout';

interface OrderTableProps {
  orders: Order[];
  /** Bir satıra dokununca (contract §7b: "tamamı dokunulabilir → o siparişin ölçü ekranını açar"). */
  onPressOrder: (orderId: string) => void;
  /** ⋮ → "Arşivle" (Kalıcılık contract §6c); onay çağıranda. */
  onArchiveOrder: (orderId: string) => void;
  /** ⋮ → "Kalıcı Olarak Sil" (Teslim S1b); onay çağıranda. */
  onDeleteOrder: (orderId: string) => void;
}

interface OrderMoreButtonProps {
  orderLabel: string;
  onOpen: (anchor: Rect) => void;
}

/**
 * Satır sonundaki ⋮ (44pt, `ORDER_MORE_COLUMN_WIDTH`). İç içe `Pressable`:
 * dokunuşu bu düğme yutar, satırın `onPress`i (ölçüye git) TETİKLENMEZ.
 */
function OrderMoreButton({ orderLabel, onOpen }: OrderMoreButtonProps) {
  const ref = useRef<View>(null);
  const readOnly = useAccountReadOnly(); // arşivle/sil yazma eylemi (W5b): yer korunur, düğme çizilmez
  if (readOnly) return <View style={{ width: ORDER_MORE_COLUMN_WIDTH, height: ORDER_MORE_COLUMN_WIDTH }} />;
  return (
    <Pressable
      ref={ref}
      onPress={() => ref.current?.measureInWindow((x, y, width, height) => onOpen({ x, y, width, height }))}
      accessibilityLabel={`${orderLabel} seçenekleri`}
      className="items-center justify-center rounded-full"
      style={{ width: ORDER_MORE_COLUMN_WIDTH, height: ORDER_MORE_COLUMN_WIDTH }}
    >
      <MaterialIcons name="more-vert" size={20} className="text-text-muted" />
    </Pressable>
  );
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
export function OrderTable({ orders, onPressOrder, onArchiveOrder, onDeleteOrder }: OrderTableProps) {
  const [containerWidth, setContainerWidth] = useState(0);
  const [menu, setMenu] = useState<{ orderId: string; anchor: Rect } | null>(null);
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
        <View style={{ width: ORDER_SUMMARY_GAP }} />
        <AppText variant="label" className="font-sans-bold" style={{ width: ORDER_STATUS_COLUMN_WIDTH }}>
          Durum
        </AppText>
        <RowChevronSpacer />
        <View style={{ width: ORDER_MORE_COLUMN_WIDTH }} />
      </View>

      {orders.map((order) => (
        <Pressable
          key={order.id}
          onPress={() => onPressOrder(order.id)}
          accessibilityLabel={`Sipariş ${formatOrderNumber(order.number)}`}
          className={`flex-row items-center border-b border-surface-alt px-[18px] ${ROW_PRESSED_CLASS}`}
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
            {order.rooms.length}
          </AppText>
          <AppText
            variant="body"
            className="font-sans-medium text-[16px] text-text-muted"
            numberOfLines={1}
            style={{ width: summaryWidth }}
          >
            {orderSummary(order)}
          </AppText>
          <View style={{ width: ORDER_SUMMARY_GAP }} />
          <View style={{ width: ORDER_STATUS_COLUMN_WIDTH }}>
            <OrderStatusBadge order={order} />
          </View>
          <RowChevron />
          <OrderMoreButton
            orderLabel={`Sipariş ${formatOrderNumber(order.number)}`}
            onOpen={(anchor) => setMenu({ orderId: order.id, anchor })}
          />
        </Pressable>
      ))}

      {menu && (
        <ActionMenu
          anchorRect={menu.anchor}
          rows={[
            {
              label: 'Arşivle',
              icon: 'archive',
              onPress: () => {
                const orderId = menu.orderId;
                setMenu(null);
                onArchiveOrder(orderId);
              },
            },
            {
              label: 'Kalıcı Olarak Sil',
              icon: 'delete-forever',
              danger: true,
              onPress: () => {
                const orderId = menu.orderId;
                setMenu(null);
                onDeleteOrder(orderId);
              },
            },
          ]}
          onClose={() => setMenu(null)}
        />
      )}
    </View>
  );
}
