import { useRouter } from 'expo-router';

import { AUTH_ENABLED } from '../../remote/config';
import { useNotificationStore } from '../../store/notificationStore';
import { BellButton } from '../notifications/NotificationBell';
import { unreadCount } from '../notifications/notificationView';
import { NOTIFICATIONS_HREF } from './phoneTabs';

/** Telefonun zili: listeyi tam ekran açar; geri tuşu geldiği sekmeye döner. */
export function PhoneBell() {
  const router = useRouter();
  const count = useNotificationStore((state) => unreadCount(state.items));
  if (!AUTH_ENABLED) return null;
  return <BellButton count={count} onPress={() => router.push(NOTIFICATIONS_HREF as never)} />;
}
