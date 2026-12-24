import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { AppText } from '../../components/ui/AppText';
import { MaterialIcons } from '../../components/ui/Icon';
import { AUTH_ENABLED } from '../../remote/config';
import { useNotificationStore } from '../../store/notificationStore';
import { TOUCH } from '../../theme/layout';
import { NotificationPanel } from './NotificationPanel';
import { badgeText, bellLabel, unreadCount } from './notificationView';

/** Zilin menünün üst ve sağ kenarına uzaklığı (dp): en dar menüde de logoya değmez. */
const BELL_EDGE_GAP = 4;

/**
 * Sol menünün sağ üst köşesindeki zil: menünün olduğu her ekranda. Menü satırı değildir (satırlar sayfa açar);
 * liste menünün hemen sağında açılır. Anahtar kapalıyken çizilmez.
 */
export function NotificationBell({ railWidth }: { railWidth: number }) {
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
        accessibilityRole="button"
        accessibilityLabel={bellLabel(count)}
        className="absolute items-center justify-center rounded-xl"
        style={{ top: BELL_EDGE_GAP, right: BELL_EDGE_GAP, width: TOUCH.closeButton, height: TOUCH.closeButton }}
      >
        <MaterialIcons name="notifications" size={26} className="text-white" />
        {count > 0 && (
          <View className="absolute items-center justify-center rounded-full bg-danger-fg px-1" style={{ top: 4, right: 3, minWidth: 20, height: 20 }}>
            <AppText variant="body" className="font-sans-bold text-[11px] text-white">
              {badgeText(count)}
            </AppText>
          </View>
        )}
      </Pressable>
      <NotificationPanel visible={open} onClose={() => setOpen(false)} anchorLeft={railWidth} />
    </>
  );
}
