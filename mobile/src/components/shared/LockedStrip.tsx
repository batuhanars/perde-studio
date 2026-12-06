import { Pressable, View } from 'react-native';

import { AppText } from '../ui/AppText';
import { MaterialIcons } from '../ui/Icon';
import { TOUCH } from '../../theme/layout';

interface LockedStripProps {
  /** `lockedLabel(order)`: "Sipariş tamamlandı · GG.AA.YYYY". */
  label: string;
  /** "Düzenlemek için aç": onaylı kilit açma (`confirmUnlockOrder`). Verilmezse (salt okunur hesap) düğme çizilmez. */
  onUnlock?: () => void;
}

/**
 * Kilitli sipariş şeridi (Sipariş Kilit L-e, tasarım s.6): yeşil (açık
 * `primary` ailesi, mevcut token'lar), onay işareti + metin, sağda "Düzenlemek
 * için aç". Hem Sipariş Özeti hem ölçü ekranında aynı bileşen; kehribar eksik
 * şeridinin (`WarningStrip`) yerini alır, ikisi birlikte çizilmez.
 */
export function LockedStrip({ label, onUnlock }: LockedStripProps) {
  return (
    <View className="flex-row items-center gap-3 border-b border-primary-border bg-primary-light px-5 py-2">
      <View className="items-center justify-center rounded-full bg-primary" style={{ width: 22, height: 22 }}>
        <MaterialIcons name="check" size={15} className="text-white" />
      </View>
      <AppText variant="body" className="flex-1 font-sans-semibold text-[15px] text-primary-dark">
        {label}
      </AppText>
      {onUnlock !== undefined && (
      <Pressable
        onPress={onUnlock}
        accessibilityLabel="Düzenlemek için aç"
        className="items-center justify-center rounded-[10px] border border-primary-border bg-white px-4"
        style={{ minHeight: TOUCH.rowMin }}
      >
        <AppText variant="body" className="font-sans-bold text-[14.5px] text-primary-dark">
          Düzenlemek için aç
        </AppText>
      </Pressable>
      )}
    </View>
  );
}
