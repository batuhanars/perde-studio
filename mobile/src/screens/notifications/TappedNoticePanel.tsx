import { useEffect } from 'react';
import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useNotificationStore } from '../../store/notificationStore';
import { TOP_BAR_HEIGHT } from '../shell/ScreenTopBar';
import { NotificationPanel } from './NotificationPanel';

/** Kutunun sağ kenardan payı (dp): üst şeritteki zilin hizası. */
const EDGE = 16;

/** Tablette anlık bildirime dokununca zil kutusu, hangi ekranda olunursa olunsun zilin köşesinde açılır. */
export function TappedNoticePanel() {
  const requested = useNotificationStore((state) => state.panelRequested);
  const { width } = useWindowDimensions();
  const { top } = useSafeAreaInsets();

  useEffect(() => {
    if (requested) void useNotificationStore.getState().refresh();
  }, [requested]);

  if (!requested) return null;
  return (
    <NotificationPanel
      visible
      onClose={() => useNotificationStore.getState().requestPanel(false)}
      anchor={{ bottom: top + TOP_BAR_HEIGHT - 8, right: width - EDGE }}
    />
  );
}
