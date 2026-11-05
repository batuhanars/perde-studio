import { memo } from 'react';
import { Pressable, View } from 'react-native';

import { RowChevron } from '../../../components/shared/RowChevron';
import { ROW_PRESSED_CLASS } from '../../../components/shared/rowChevronStyle';
import { AppText } from '../../../components/ui/AppText';
import type { OrderResult } from '../../../domain/archiveSearch';
import { formatOrderDate, formatOrderNumber } from '../../../domain/order';
import { ArchiveMenuButton, type ArchiveRecordActions } from '../../archive/ArchiveMenuButton';
import { OrderStatusBadge } from './OrderStatusBadge';
import { RESULT_DATE_COLUMN_WIDTH, RESULT_NUMBER_COLUMN_WIDTH, ORDER_STATUS_COLUMN_WIDTH } from './orderTableLayout';


interface OrderResultRowProps {
  entry: OrderResult;
  customerWidth: number;
  matchWidth: number;
  /** Tablonun son satırı: alt köşeler yuvarlanır, alt kenar çizilir (H2-b). */
  last: boolean;
  /** Aktif satıra dokununca (müşteri detayındaki satırla aynı yer). Arşiv ekranında kullanılmaz. */
  onPressOrder: (orderId: string) => void;
  /** Arşiv ekranında verilir: satır dokunulmaz, ⋮ → "Arşivden Çıkar" / "Kalıcı Olarak Sil" (Arşiv Arama A-e, Teslim D-c). */
  archiveActions?: ArchiveRecordActions;
}

/**
 * "Siparişler" tablosunun tek satırı (Arşiv Arama A-c; Arama Hızı H2-a'da
 * `OrderResultsSection`dan ayrıldı). Görsel dil müşteri detayındaki
 * `OrderTable`la aynı; yan kenarlar bu parçada çizilir. Eşleşme metni
 * `searchArchive`ten hazır gelir; taşarsa tek satır, sonda "…".
 */
export const OrderResultRow = memo(function OrderResultRow({
  entry,
  customerWidth,
  matchWidth,
  last,
  onPressOrder,
  archiveActions,
}: OrderResultRowProps) {
  const { order, customer, matchText } = entry;
  const archiveView = archiveActions !== undefined;
  const label = `Sipariş ${formatOrderNumber(order.number)}`;
  const cells = (
    <>
      <View style={{ width: customerWidth }}>
        <AppText variant="body" className="font-sans-bold text-[16px] text-text" numberOfLines={1}>
          {customer?.name ?? '—'}
        </AppText>
        {archiveView && order.archivedAt !== null && (
          <AppText variant="body" className="font-sans-medium text-[13px] text-text-label" numberOfLines={1}>
            {`Arşivlendi · ${formatOrderDate(order.archivedAt)}`}
          </AppText>
        )}
      </View>
      <AppText variant="measurement" className="font-num-bold text-[21px] text-text" style={{ width: RESULT_NUMBER_COLUMN_WIDTH }}>
        {formatOrderNumber(order.number)}
      </AppText>
      <AppText variant="measurement" className="text-[20px] text-text-secondary" style={{ width: RESULT_DATE_COLUMN_WIDTH }}>
        {formatOrderDate(order.orderDate)}
      </AppText>
      <AppText
        variant="body"
        className="font-sans-medium text-[16px] text-text-muted"
        numberOfLines={1}
        ellipsizeMode="tail"
        style={{ width: matchWidth }}
      >
        {matchText}
      </AppText>
      <View style={{ width: ORDER_STATUS_COLUMN_WIDTH }}>
        <OrderStatusBadge order={order} />
      </View>
    </>
  );

  return (
    <View
      className={`border-x border-line-softer bg-white ${last ? 'overflow-hidden rounded-b-[14px] border-b' : ''}`}
    >
      {archiveView ? (
        <View
          accessibilityLabel={label}
          className="flex-row items-center border-b border-surface-alt px-[18px]"
          style={{ minHeight: 72, paddingVertical: 16 }}
        >
          {cells}
          <ArchiveMenuButton
            label={label}
            onRestore={() => archiveActions.onRestore(order.id)}
            onDelete={archiveActions.onDelete === undefined ? undefined : () => archiveActions.onDelete?.(order.id)}
          />
        </View>
      ) : (
        <Pressable
          onPress={() => onPressOrder(order.id)}
          accessibilityLabel={label}
          className={`flex-row items-center border-b border-surface-alt px-[18px] ${ROW_PRESSED_CLASS}`}
          style={{ minHeight: 72, paddingVertical: 16 }}
        >
          {cells}
          <RowChevron />
        </Pressable>
      )}
    </View>
  );
});
