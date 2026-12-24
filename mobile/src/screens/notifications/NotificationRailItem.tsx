import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { AppText } from '../../components/ui/AppText';
import { AUTH_ENABLED } from '../../remote/config';
import { useNotificationStore } from '../../store/notificationStore';
import { TOUCH } from '../../theme/layout';
import { NotificationPanel } from './NotificationPanel';
import { badgeText, bellLabel, NOTIFICATION_TEXT, unreadCount } from './notificationView';

/** Sol menüdeki "Bildirimler" satırı: okunmamış sayacı sağda, menünün olduğu her ekranda. Anahtar kapalıyken çizilmez. */
export function NotificationRailItem() {
  const [open, setOpen] = useState(false);
  const count = useNotificationStore((state) => unreadCount(state.items));

  if (!AUTH_ENABLED) return null;

  function openPanel() {
    setOpen(true);
    void useNotificationStore.getState().refresh();
  }

  return (
    <>
      <Pressable
        onPress={openPanel}
        accessibilityLabel={bellLabel(count)}
        className="flex-row items-center justify-between gap-2 rounded-[10px] px-3.5"
        style={{ minHeight: TOUCH.buttonMin }}
      >
        <AppText variant="body" numberOfLines={1} className="shrink font-sans-bold text-[16.5px] text-white">
          {NOTIFICATION_TEXT.title}
        </AppText>
        {count > 0 && (
          <View className="items-center justify-center rounded-full bg-danger-fg px-1.5" style={{ minWidth: 24, height: 24 }}>
            <AppText variant="body" className="font-sans-bold text-[12.5px] text-white">
              {badgeText(count)}
            </AppText>
          </View>
        )}
      </Pressable>
      <NotificationPanel visible={open} onClose={() => setOpen(false)} />
    </>
  );
}
