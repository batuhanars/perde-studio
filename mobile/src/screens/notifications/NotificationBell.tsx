import { type Ref, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';

import { AppText } from '../../components/ui/AppText';
import { MaterialIcons } from '../../components/ui/Icon';
import { AUTH_ENABLED } from '../../remote/config';
import { useNotificationStore } from '../../store/notificationStore';
import { TOUCH } from '../../theme/layout';
import { NotificationPanel } from './NotificationPanel';
import { badgeText, bellLabel, unreadCount } from './notificationView';

/** Zil düğmesinin görünümü (tablet ve telefon). */
export function BellButton({ ref, count, onPress }: { ref?: Ref<View>; count: number; onPress: () => void }) {
  return (
    <Pressable
      ref={ref}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={bellLabel(count)}
      className="items-center justify-center rounded-xl border border-line-strong bg-white"
      style={{ width: TOUCH.closeButton, height: TOUCH.closeButton }}
    >
      <MaterialIcons name="notifications" size={24} className="text-text-secondary" />
      {count > 0 && (
        <View className="absolute items-center justify-center rounded-full bg-danger-fg px-1" style={{ top: -6, right: -6, minWidth: 20, height: 20 }}>
          <AppText variant="body" className="font-sans-bold text-[11px] text-white">
            {badgeText(count)}
          </AppText>
        </View>
      )}
    </Pressable>
  );
}

/**
 * Üst şeridin en sağındaki zil: sol menülü her ekranda aynı yerde (web paneldeki gibi). Liste zilin altında açılır.
 * Anahtar kapalıyken çizilmez.
 */
export function NotificationBell() {
  const button = useRef<View>(null);
  // Şeridin üstünde abonelik uyarısı olabilir: zilin yeri açarken ölçülür. `null` = kapalı.
  const [anchor, setAnchor] = useState<{ bottom: number; right: number } | null>(null);
  const count = useNotificationStore((state) => unreadCount(state.items));

  if (!AUTH_ENABLED) return null;

  function openPanel() {
    // `measureInWindow` Android'de durum çubuğu payını düşüyor, kutu zile biniyordu: kök görünüme göre ölçülür.
    button.current?.measure((_x, _y, width, height, pageX, pageY) => setAnchor({ bottom: pageY + height, right: pageX + width }));
    void useNotificationStore.getState().refresh();
  }

  return (
    <>
      <BellButton ref={button} count={count} onPress={openPanel} />
      {anchor !== null && <NotificationPanel visible onClose={() => setAnchor(null)} anchor={anchor} />}
    </>
  );
}
