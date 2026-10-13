import { useState } from 'react';
import { type LayoutChangeEvent, Pressable, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import type { OrderResult } from '../../../domain/archiveSearch';
import { formatOrderDate, formatOrderNumber } from '../../../domain/order';
import { OrderStatusBadge } from './OrderStatusBadge';
import {
  computeResultColumnWidths,
  ORDER_MORE_COLUMN_WIDTH,
  ORDER_STATUS_COLUMN_WIDTH,
  RESULT_DATE_COLUMN_WIDTH,
  RESULT_NUMBER_COLUMN_WIDTH,
} from './orderTableLayout';
import { RestoreMenuButton } from './RestoreMenuButton';

interface OrderResultsSectionProps {
  results: OrderResult[];
  /** Aktif sipariş satırına dokununca (müşteri detayındaki satırla aynı yer). Arşiv görünümünde kullanılmaz. */
  onPressOrder: (orderId: string) => void;
  /** Arşiv görünümünde verilir: satır dokunulmaz, ⋮ → "Arşivden Çıkar" (Arşiv Arama A-e). */
  onRestoreOrder?: (orderId: string) => void;
}

/**
 * "Siparişler · N" bölümü (Arşiv Arama A-b/A-c). Görsel dil müşteri
 * detayındaki `OrderTable`la aynı (kart, başlık şeridi, 72 yükseklik, ayraç,
 * `OrderStatusBadge`); sütunlar Müşteri · Sipariş · Tarih · Eşleşme · Durum.
 * Sütunlar ölçülür (`computeResultColumnWidths`), `flexGrow` yok. Eşleşme
 * metni `searchArchive`ten hazır gelir; taşarsa tek satır, sonda "…".
 */
export function OrderResultsSection({ results, onPressOrder, onRestoreOrder }: OrderResultsSectionProps) {
  const [containerWidth, setContainerWidth] = useState(0);
  const archiveView = onRestoreOrder !== undefined;
  const widths = computeResultColumnWidths(containerWidth, archiveView);

  function handleLayout(event: LayoutChangeEvent) {
    setContainerWidth(event.nativeEvent.layout.width);
  }

  return (
    <View className="gap-3">
      <AppText variant="label" className="font-sans-bold">
        {`Siparişler · ${results.length}`}
      </AppText>

      <View className="overflow-hidden rounded-[14px] border border-line-softer bg-white" onLayout={handleLayout}>
        <View className="flex-row border-b border-line-softer bg-surface-raised px-[18px] py-3">
          <AppText variant="label" className="font-sans-bold" style={{ width: widths.customer }}>
            Müşteri
          </AppText>
          <AppText variant="label" className="font-sans-bold" style={{ width: RESULT_NUMBER_COLUMN_WIDTH }}>
            Sipariş
          </AppText>
          <AppText variant="label" className="font-sans-bold" style={{ width: RESULT_DATE_COLUMN_WIDTH }}>
            Tarih
          </AppText>
          <AppText variant="label" className="font-sans-bold" style={{ width: widths.match }}>
            Eşleşme
          </AppText>
          <AppText variant="label" className="font-sans-bold" style={{ width: ORDER_STATUS_COLUMN_WIDTH }}>
            Durum
          </AppText>
          {archiveView && <View style={{ width: ORDER_MORE_COLUMN_WIDTH }} />}
        </View>

        {results.map(({ order, customer, matchText }) => {
          const label = `Sipariş ${formatOrderNumber(order.number)}`;
          const cells = (
            <>
              <View style={{ width: widths.customer }}>
                <AppText variant="body" className="font-sans-bold text-[16px] text-text" numberOfLines={1}>
                  {customer?.name ?? '—'}
                </AppText>
                {archiveView && order.archivedAt !== null && (
                  <AppText variant="body" className="font-sans-medium text-[13px] text-text-label" numberOfLines={1}>
                    {`Arşivlendi · ${formatOrderDate(order.archivedAt)}`}
                  </AppText>
                )}
              </View>
              <AppText
                variant="measurement"
                className="font-num-bold text-[21px] text-text"
                style={{ width: RESULT_NUMBER_COLUMN_WIDTH }}
              >
                {formatOrderNumber(order.number)}
              </AppText>
              <AppText
                variant="measurement"
                className="text-[20px] text-text-secondary"
                style={{ width: RESULT_DATE_COLUMN_WIDTH }}
              >
                {formatOrderDate(order.orderDate)}
              </AppText>
              <AppText
                variant="body"
                className="font-sans-medium text-[16px] text-text-muted"
                numberOfLines={1}
                ellipsizeMode="tail"
                style={{ width: widths.match }}
              >
                {matchText}
              </AppText>
              <View style={{ width: ORDER_STATUS_COLUMN_WIDTH }}>
                <OrderStatusBadge order={order} />
              </View>
            </>
          );

          return archiveView ? (
            <View
              key={order.id}
              accessibilityLabel={label}
              className="flex-row items-center border-b border-surface-alt px-[18px]"
              style={{ minHeight: 72, paddingVertical: 16 }}
            >
              {cells}
              <RestoreMenuButton label={label} onRestore={() => onRestoreOrder(order.id)} />
            </View>
          ) : (
            <Pressable
              key={order.id}
              onPress={() => onPressOrder(order.id)}
              accessibilityLabel={label}
              className="flex-row items-center border-b border-surface-alt px-[18px]"
              style={{ minHeight: 72, paddingVertical: 16 }}
            >
              {cells}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
