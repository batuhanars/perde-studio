import { Redirect } from 'expo-router';

import { SHOWS_PHONE_LAYOUT } from '../../../src/lib/deviceLayout';
import { TodayScreen } from '../../../src/screens/phone/today/TodayScreen';

/** Telefonun açılış ekranı (`/today`). Tablette Müşteriler'e döner. */
export default function TodayRoute() {
  return SHOWS_PHONE_LAYOUT ? <TodayScreen /> : <Redirect href="/customers" />;
}
