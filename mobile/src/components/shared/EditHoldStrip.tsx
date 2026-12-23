import { Pressable, View } from 'react-native';

import { holdLine } from '@shared/domain/editHold';
import { useEditHoldStore } from '../../store/editHoldStore';
import { syncThenClaim } from '../../store/syncThenPeek';
import { TOUCH } from '../../theme/layout';
import { AppText } from '../ui/AppText';
import { MaterialIcons } from '../ui/Icon';

/**
 * Düzenleme tutuşu şeridi (Web D1 §2b). Kehribar ton (`WarningStrip` ailesi): sipariş başka istemcide
 * düzenleniyorsa "Düzenleniyor: <ad> · Panel" / "Sahada: <ad> · Tablet" ve "Yenile" (önce eşitler, sonra `claim`'i yeniden dener);
 * "Düzenlemeye Aç" ile bırakılmışsa "Düzenlemeye açıldı". Hiçbiri yoksa hiçbir şey çizilmez. Ölçü ekranı ve Özet
 * aynı bileşeni kullanır. "Kilit" kelimesi geçmez: o, "Siparişi Kilitle"dir.
 */
export function EditHoldStrip({ orderId }: { orderId: string }) {
  const holder = useEditHoldStore((state) => state.holders[orderId] ?? null);
  const released = useEditHoldStore((state) => state.unheld[orderId] === 'released');
  if (holder === null && !released) return null;

  if (holder === null) {
    return (
      <View className="flex-row items-center gap-3 border-b border-primary-border bg-primary-light px-5 py-2">
        <MaterialIcons name="lock-open" size={20} className="text-primary-dark" />
        <AppText variant="body" className="flex-1 font-sans-semibold text-[15px] text-primary-dark">
          Düzenlemeye açıldı
        </AppText>
      </View>
    );
  }

  return (
    <View className="flex-row items-center gap-3 border-b border-eksik-border bg-eksik-bg-alt px-5 py-2">
      <MaterialIcons name="edit-off" size={20} className="text-eksik-dark" />
      <AppText variant="body" className="flex-1 font-sans-semibold text-[15px] text-eksik-dark">
        {holdLine(holder)}
      </AppText>
      <Pressable
        onPress={() => void syncThenClaim(orderId)}
        accessibilityLabel="Yenile"
        className="items-center justify-center rounded-[10px] border border-eksik-border bg-white px-4"
        style={{ minHeight: TOUCH.rowMin }}
      >
        <AppText variant="body" className="font-sans-bold text-[14.5px] text-eksik-dark">
          Yenile
        </AppText>
      </Pressable>
    </View>
  );
}
