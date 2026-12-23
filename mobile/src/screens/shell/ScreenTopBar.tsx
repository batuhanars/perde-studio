import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { AppText } from '../../components/ui/AppText';
import { MaterialIcons } from '../../components/ui/Icon';
import { TOUCH } from '../../theme/layout';

/** Şerit yüksekliği (Sipariş Akışı contract §7a: "Yükseklik 76"). */
const TOP_BAR_HEIGHT = 76;

interface ScreenTopBarProps {
  title: string;
  /** Başlığın altında küçük metin (ör. "12 kumaş · 5 marka"). */
  subtitle?: string;
  /** Verilirse sağda "+ <actionLabel>" düğmesi. */
  actionLabel?: string;
  onAction?: () => void;
  /** Sağda, düğmenin solunda duran yan öğe (ör. bildirim zili). */
  aside?: ReactNode;
}

/**
 * Sol menülü ekranların ortak üst şeridi: solda başlık (+ isteğe bağlı alt
 * metin), sağda isteğe bağlı birincil düğme. `CustomersTopBar`in gövdesi
 * buraya taşındı (Fiyat Tur P2: üç ekran aynı şeridi kullanıyor).
 */
export function ScreenTopBar({ title, subtitle, actionLabel, onAction, aside }: ScreenTopBarProps) {
  return (
    <View
      className="flex-row items-center justify-between border-b border-line bg-white px-6"
      style={{ height: TOP_BAR_HEIGHT }}
    >
      <View className="shrink">
        <AppText variant="body" className="font-sans-bold text-[26px] text-text" style={{ letterSpacing: -0.26 }}>
          {title}
        </AppText>
        {subtitle !== undefined && (
          <AppText variant="subtitle" className="text-[13.5px]" numberOfLines={1}>
            {subtitle}
          </AppText>
        )}
      </View>

      <View className="flex-row items-center gap-3">
        {aside}
        {actionLabel !== undefined && onAction !== undefined && (
          <Pressable
            onPress={onAction}
            accessibilityLabel={actionLabel}
            className="flex-row items-center justify-center gap-2 rounded-xl bg-primary px-6"
            style={{
              minHeight: TOUCH.buttonMin,
              maxHeight: TOUCH.buttonMax,
              // Tasarımın düğme dili: altında 2px primary-dark gölge. NativeWind
              // `className` shadow* token okuyamıyor, inline.
              shadowColor: '#11243B',
              shadowOffset: { width: 0, height: 2 },
              shadowOpacity: 1,
              shadowRadius: 0,
              elevation: 2,
            }}
          >
            <MaterialIcons name="add" size={20} className="text-white" />
            <AppText variant="body" className="font-sans-bold text-[17px] text-white">
              {actionLabel}
            </AppText>
          </Pressable>
        )}
      </View>
    </View>
  );
}
