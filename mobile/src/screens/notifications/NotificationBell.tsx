import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { AppText } from '../../components/ui/AppText';
import { MaterialIcons } from '../../components/ui/Icon';
import { AUTH_ENABLED } from '../../remote/config';
import { useNotificationStore } from '../../store/notificationStore';
import { TOUCH } from '../../theme/layout';
import { NotificationPanel } from './NotificationPanel';
import { badgeText, bellLabel, unreadCount } from './notificationView';

/** Müşteriler üst şeridindeki zil (Tablet N3). Anahtar kapalıyken çizilmez. */
export function NotificationBell() {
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
        className="items-center justify-center rounded-xl border border-line-strong bg-white"
        style={{ width: TOUCH.closeButton, height: TOUCH.closeButton }}
      >
        <MaterialIcons name="notifications" size={24} className="text-text-secondary" />
        {count > 0 && (
          <View
            className="absolute items-center justify-center rounded-full bg-danger-fg px-1"
            style={{ top: -6, right: -6, minWidth: 20, height: 20 }}
          >
            <AppText variant="body" className="font-sans-bold text-[11px] text-white">
              {badgeText(count)}
            </AppText>
          </View>
        )}
      </Pressable>
      <NotificationPanel visible={open} onClose={() => setOpen(false)} />
    </>
  );
}
