import { Pressable, View } from 'react-native';

import { AppText } from '../../components/ui/AppText';
import { TOUCH } from '../../theme/layout';

interface WarningStripProps {
  text: string;
  /** "Eksikleri Gör": ölçü ekranına geri döner (özetten geri ile aynı). */
  onSeeMissing: () => void;
}

/**
 * Uyarı şeridi (Ö5): kehribar, engelleyici değil, hatırlatma tonunda. Metni
 * `orderWarningText` üretir ("N ölçü eksik · N satırın fiyatı eksik"); eksik
 * yoksa çağıran bunu hiç çizmez.
 */
export function WarningStrip({ text, onSeeMissing }: WarningStripProps) {
  return (
    <View className="flex-row items-center gap-3 border-b border-eksik-border bg-eksik-bg-alt px-5 py-2">
      <View className="items-center justify-center rounded-full bg-eksik-border" style={{ width: 22, height: 22 }}>
        <AppText variant="measurement" className="font-num-bold text-[15px] text-white">
          ?
        </AppText>
      </View>
      <AppText variant="body" className="flex-1 font-sans-semibold text-[15px] text-eksik-dark">
        {text}
      </AppText>
      <Pressable
        onPress={onSeeMissing}
        accessibilityLabel="Eksikleri Gör"
        className="items-center justify-center rounded-[10px] border border-eksik-border bg-white px-4"
        style={{ minHeight: TOUCH.rowMin }}
      >
        <AppText variant="body" className="font-sans-bold text-[14.5px] text-eksik-dark">
          Eksikleri Gör
        </AppText>
      </Pressable>
    </View>
  );
}
