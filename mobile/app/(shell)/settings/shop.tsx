import { Redirect } from 'expo-router';

import { SHOWS_PHONE_LAYOUT } from '../../../src/lib/deviceLayout';
import { ShopInfoPage } from '../../../src/screens/phone/settings/ShopInfoPage';

/** Telefonun ayar alt sayfası; tablette Ayarlar sekmelerine döner. */
export default function Route() {
  return SHOWS_PHONE_LAYOUT ? <ShopInfoPage /> : <Redirect href="/settings" />;
}
