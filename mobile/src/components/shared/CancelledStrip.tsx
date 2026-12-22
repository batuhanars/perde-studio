import { Pressable, View } from 'react-native';

import { AppText } from '../ui/AppText';
import { MaterialIcons } from '../ui/Icon';
import { TOUCH } from '../../theme/layout';

interface CancelledStripProps {
  /** `cancelledLabel(order)`: "Sipariş iptal edildi · GG.AA.YYYY". */
  label: string;
  /** "İptali Geri Al" (onaylı). Verilmezse (salt okunur hesap) düğme çizilmez. */
  onUncancel?: () => void;
}

/**
 * İptal sipariş şeridi (Teslim Revize BE): `LockedStrip`in ikizi, İptal rozetinin pasif gri ailesinde (mevcut token'lar).
 * Hem Sipariş Özeti hem ölçü ekranında aynı bileşen; kilit şeridinin ve eksik şeridinin yerini alır.
 */
export function CancelledStrip({ label, onUncancel }: CancelledStripProps) {
  return (
    <View className="flex-row items-center gap-3 border-b border-line-strong bg-surface-alt px-5 py-2">
      <MaterialIcons name="block" size={22} className="text-text-muted" />
      <AppText variant="body" className="flex-1 font-sans-semibold text-[15px] text-text-secondary">
        {label}
      </AppText>
      {onUncancel !== undefined && (
        <Pressable
          onPress={onUncancel}
          accessibilityLabel="İptali Geri Al"
          className="items-center justify-center rounded-[10px] border border-line-strong bg-white px-4"
          style={{ minHeight: TOUCH.rowMin }}
        >
          <AppText variant="body" className="font-sans-bold text-[14.5px] text-text-secondary">
            İptali Geri Al
          </AppText>
        </Pressable>
      )}
    </View>
  );
}
