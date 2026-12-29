import { View } from 'react-native';

import { AppText } from '../../components/ui/AppText';
import { SHOWS_PHONE_LAYOUT } from '../../lib/deviceLayout';
import { NotificationBell } from '../notifications/NotificationBell';
import { PhoneBell } from '../phone/PhoneBell';

/** Şerit yüksekliği (Sipariş Akışı contract §7a: "Yükseklik 76"). */
export const TOP_BAR_HEIGHT = 76;

interface ScreenTopBarProps {
  title: string;
  /** Başlığın altında küçük metin (ör. "12 kumaş · 5 marka"). */
  subtitle?: string;
}

/**
 * Sol menülü ekranların ortak üst şeridi: solda başlık (+ isteğe bağlı alt
 * metin), sağda yalnız bildirim zili; ekleme düğmeleri içerikte, listenin yanındadır.
 */
export function ScreenTopBar({ title, subtitle }: ScreenTopBarProps) {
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

      {SHOWS_PHONE_LAYOUT ? <PhoneBell /> : <NotificationBell />}
    </View>
  );
}
