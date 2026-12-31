import { Redirect } from 'expo-router';

import { SHOWS_PHONE_LAYOUT } from '../../../src/lib/deviceLayout';
import { PriceSettingsPage } from '../../../src/screens/phone/settings/PriceSettingsPage';

/** Telefonun ayar alt sayfası; tablette Ayarlar sekmelerine döner. */
export default function Route() {
  return SHOWS_PHONE_LAYOUT ? <PriceSettingsPage /> : <Redirect href="/settings" />;
}
