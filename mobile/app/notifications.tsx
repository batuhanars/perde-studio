import { Redirect } from 'expo-router';

import { SHOWS_PHONE_LAYOUT } from '../src/lib/deviceLayout';
import { NotificationsScreen } from '../src/screens/phone/notifications/NotificationsScreen';

/** Telefonun `/notifications` sayfası (sekme çubuğu yok). Tablette Müşteriler'e döner. */
export default function NotificationsRoute() {
  if (!SHOWS_PHONE_LAYOUT) return <Redirect href="/customers" />;
  return <NotificationsScreen />;
}
