import { memo } from 'react';
import { View } from 'react-native';

import { RowChevronSpacer } from '../../../components/shared/RowChevron';
import { AppText } from '../../../components/ui/AppText';
import { ORDER_MORE_COLUMN_WIDTH, ORDER_STATUS_COLUMN_WIDTH, RESULT_DATE_COLUMN_WIDTH, RESULT_NUMBER_COLUMN_WIDTH } from './orderTableLayout';

interface OrderResultsTableHeaderProps {
  customerWidth: number;
  matchWidth: number;
  archiveView: boolean;
  /** Tabloda satır yoksa başlık şeridi tablonun tamamıdır (alt köşeler de yuvarlak). */
  hasRows: boolean;
}

/**
 * Sipariş sonuç tablosunun çerçeve üstü + başlık şeridi (Arama Hızı H2-b).
 * Eski tek `View` çerçevesi sanal listede parçalandı: başlık parçası üst
 * köşeleri ve üç kenarı, satırlar (`OrderResultRow`) yan kenarları, son satır
 * alt köşeleri çizer — birleşince eski çerçeveyle aynı görüntü.
 */
export const OrderResultsTableHeader = memo(function OrderResultsTableHeader({
  customerWidth,
  matchWidth,
  archiveView,
  hasRows,
}: OrderResultsTableHeaderProps) {
  return (
    <View
      className={`overflow-hidden border border-line-softer bg-white ${hasRows ? 'rounded-t-[14px] border-b-0' : 'rounded-[14px]'}`}
    >
      <View className="flex-row border-b border-line-softer bg-surface-raised px-[18px] py-3">
        <AppText variant="label" className="font-sans-bold" style={{ width: customerWidth }}>
          Müşteri
        </AppText>
        <AppText variant="label" className="font-sans-bold" style={{ width: RESULT_NUMBER_COLUMN_WIDTH }}>
          Sipariş
        </AppText>
        <AppText variant="label" className="font-sans-bold" style={{ width: RESULT_DATE_COLUMN_WIDTH }}>
          Tarih
        </AppText>
        <AppText variant="label" className="font-sans-bold" style={{ width: matchWidth }}>
          Eşleşme
        </AppText>
        <AppText variant="label" className="font-sans-bold" style={{ width: ORDER_STATUS_COLUMN_WIDTH }}>
          Durum
        </AppText>
        {archiveView ? <View style={{ width: ORDER_MORE_COLUMN_WIDTH }} /> : <RowChevronSpacer />}
      </View>
    </View>
  );
});
