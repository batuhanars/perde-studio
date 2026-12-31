import { Redirect } from 'expo-router';

import { SHOWS_PHONE_LAYOUT } from '../../../src/lib/deviceLayout';
import { ReportPinPage } from '../../../src/screens/phone/settings/ReportPinPage';

/** Telefonun ayar alt sayfası; tablette Ayarlar sekmelerine döner. */
export default function Route() {
  return SHOWS_PHONE_LAYOUT ? <ReportPinPage /> : <Redirect href="/settings" />;
}
