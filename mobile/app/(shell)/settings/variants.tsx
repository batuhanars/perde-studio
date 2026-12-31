import { Redirect } from 'expo-router';

import { SHOWS_PHONE_LAYOUT } from '../../../src/lib/deviceLayout';
import { VariantTypesPage } from '../../../src/screens/phone/settings/VariantTypesPage';

/** Telefonun ayar alt sayfası; tablette Ayarlar sekmelerine döner. */
export default function Route() {
  return SHOWS_PHONE_LAYOUT ? <VariantTypesPage /> : <Redirect href="/settings" />;
}
