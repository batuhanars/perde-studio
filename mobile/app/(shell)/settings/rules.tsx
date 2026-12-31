import { Redirect } from 'expo-router';

import { SHOWS_PHONE_LAYOUT } from '../../../src/lib/deviceLayout';
import { QuantityRulesPage } from '../../../src/screens/phone/settings/QuantityRulesPage';

/** Telefonun ayar alt sayfası; tablette Ayarlar sekmelerine döner. */
export default function Route() {
  return SHOWS_PHONE_LAYOUT ? <QuantityRulesPage /> : <Redirect href="/settings" />;
}
