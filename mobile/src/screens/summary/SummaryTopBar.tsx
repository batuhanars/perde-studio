import { Pressable, View } from 'react-native';

import { BackButton } from '../../components/shared/BackButton';
import { EditHoldMenuButton } from '../../components/shared/EditHoldMenuButton';
import { AppText } from '../../components/ui/AppText';
import { orderDay } from '@shared/domain/archiveSearch';
import { formatOrderNumber, isOrderCancelled, isOrderLockedOrCancelled, type Order } from '@shared/domain/order';
import { useAccountReadOnly } from '../../store/authStore';
import { useEditHolder } from '../../store/editHoldStore';
import { TOUCH } from '../../theme/layout';
import { DeliveryDateBox } from './DeliveryDateBox';

/** Şerit yüksekliği: ölçü ekranı `TopBar`ıyla aynı (68, tasarım şeridi); tarih kutuları büyütürse uzar. */
const TOP_BAR_HEIGHT = 68;

interface SummaryTopBarProps {
  order: Order;
  subtitle: string;
  onBack: () => void;
  /** "Ölçü" (odasız açık işte "Ölçü Al"): tuvali açar; tamamlanmış işte tuval salt okunurdur. */
  measureLabel: string;
  onOpenMeasurement: () => void;
  onDeliveryDateChange: (stored: string | null) => void;
  onOrderDateChange: (day: string) => void;
}

/**
 * Sipariş Özeti başlığı (Ö7): geri, "Sipariş Özeti · #N", alt satır; sağda
 * Sipariş Tarihi (seçici; kilitliyken salt okunur, Teslim J4) ve Teslim Tarihi (seçici). Model No kutusu
 * Teslim D-g'de kalktı. Dar ekranda kutular oranla küçülür (`flexShrink`).
 * §5b: iPad'de donanım geri tuşu yok, geri düğmesi tek çıkış.
 */
export function SummaryTopBar({ order, subtitle, onBack, measureLabel, onOpenMeasurement, onDeliveryDateChange, onOrderDateChange }: SummaryTopBarProps) {
  // Hesap salt okunur ya da sipariş başka istemcide düzenleniyor (Web D1): tarihler değişmez.
  const accountReadOnly = useAccountReadOnly();
  const editBlocked = useEditHolder(order.id) !== null;
  const readOnly = accountReadOnly || editBlocked || isOrderCancelled(order);
  return (
    <View
      className="flex-row items-center gap-3 border-b border-line-strong bg-surface px-5 py-2"
      style={{ minHeight: TOP_BAR_HEIGHT }}
    >
      <BackButton onPress={onBack} />

      <View className="flex-1 justify-center gap-px pr-3">
        <AppText variant="body" className="font-sans-bold text-[22px] text-text" numberOfLines={1}>
          {`İş Özeti · ${formatOrderNumber(order.number)}`}
        </AppText>
        <AppText variant="body" className="font-sans-medium text-[13px] text-text-muted" numberOfLines={1}>
          {subtitle}
        </AppText>
      </View>

      <View className="shrink flex-row items-end gap-3">
        <DeliveryDateBox
          label="İş Tarihi"
          value={orderDay(order.orderDate)}
          onChange={(stored) => stored !== null && onOrderDateChange(stored)}
          clearable={false}
          disabled={isOrderLockedOrCancelled(order) || readOnly}
          accessibilityLabel="İş tarihi"
        />
        <DeliveryDateBox
          label="Teslim Tarihi"
          value={order.deliveryDate}
          onChange={onDeliveryDateChange}
          disabled={readOnly}
          accessibilityLabel="Teslim tarihi"
          clearAccessibilityLabel="Teslim tarihini temizle"
        />
        <EditHoldMenuButton orderId={order.id} />
        <Pressable
          onPress={onOpenMeasurement}
          accessibilityRole="button"
          accessibilityLabel={measureLabel}
          className="items-center justify-center rounded-xl bg-primary px-6"
          style={{ minHeight: TOUCH.buttonMin }}
        >
          <AppText variant="body" className="font-sans-bold text-[16px] text-white">
            {measureLabel}
          </AppText>
        </Pressable>
      </View>
    </View>
  );
}
