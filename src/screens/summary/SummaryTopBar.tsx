import { useWindowDimensions, View } from 'react-native';

import { BackButton } from '../../components/shared/BackButton';
import { AppText } from '../../components/ui/AppText';
import { formatOrderDate, formatOrderNumber, type Order } from '../../domain/order';
import { clampWidth, LAYOUT, TOUCH } from '../../theme/layout';
import { DeliveryDateBox } from './DeliveryDateBox';

/** Şerit yüksekliği: ölçü ekranı `TopBar`ıyla aynı (68, tasarım şeridi); tarih kutuları büyütürse uzar. */
const TOP_BAR_HEIGHT = 68;

interface SummaryTopBarProps {
  order: Order;
  subtitle: string;
  onBack: () => void;
  onDeliveryDateChange: (stored: string | null) => void;
}

/**
 * Sipariş Özeti başlığı (Ö7): geri, "Sipariş Özeti · #N", alt satır; sağda
 * Sipariş Tarihi (yalnız gösterilir) ve Teslim Tarihi (seçici). Model No kutusu
 * Teslim D-g'de kalktı. Dar ekranda kutular oranla küçülür (`flexShrink`).
 * §5b: iPad'de donanım geri tuşu yok, geri düğmesi tek çıkış.
 */
export function SummaryTopBar({ order, subtitle, onBack, onDeliveryDateChange }: SummaryTopBarProps) {
  const { width: screenWidth } = useWindowDimensions();
  const dateBoxWidth = clampWidth(screenWidth, LAYOUT.summaryDateBox);
  return (
    <View
      className="flex-row items-center gap-3 border-b border-line-strong bg-surface px-5 py-2"
      style={{ minHeight: TOP_BAR_HEIGHT }}
    >
      <BackButton onPress={onBack} />

      <View className="flex-1 justify-center gap-px pr-3">
        <AppText variant="body" className="font-sans-bold text-[22px] text-text" numberOfLines={1}>
          {`Sipariş Özeti · ${formatOrderNumber(order.number)}`}
        </AppText>
        <AppText variant="body" className="font-sans-medium text-[13px] text-text-muted" numberOfLines={1}>
          {subtitle}
        </AppText>
      </View>

      <View className="shrink flex-row items-end gap-3">
        <View style={{ width: dateBoxWidth, flexShrink: 1, minWidth: 0 }}>
          <AppText variant="label" className="font-sans-bold text-[11px] tracking-[0.08em]">
            Sipariş Tarihi
          </AppText>
          <View
            className="justify-center rounded-[10px] border border-line-soft bg-surface-alt px-3"
            style={{ minHeight: TOUCH.rowMin }}
          >
            <AppText variant="measurement" className="font-num-bold text-[18px] text-text-secondary" numberOfLines={1}>
              {formatOrderDate(order.orderDate)}
            </AppText>
          </View>
        </View>
        <DeliveryDateBox value={order.deliveryDate} onChange={onDeliveryDateChange} />
      </View>
    </View>
  );
}
