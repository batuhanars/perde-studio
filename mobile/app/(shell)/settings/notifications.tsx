import { Redirect } from 'expo-router';

import { SHOWS_PHONE_LAYOUT } from '../../../src/lib/deviceLayout';
import { NotificationsPage } from '../../../src/screens/phone/settings/NotificationsPage';

/** Telefonun ayar alt sayfası; tablette Ayarlar sekmelerine döner. */
export default function Route() {
  return SHOWS_PHONE_LAYOUT ? <NotificationsPage /> : <Redirect href="/settings" />;
}
