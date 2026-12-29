import { Redirect } from 'expo-router';

import { SHOWS_PHONE_LAYOUT } from '../../../src/lib/deviceLayout';
import { CalendarScreen } from '../../../src/screens/phone/calendar/CalendarScreen';

/** Telefonun Takvim sekmesi (`/calendar`). Tablette Müşteriler'e döner. */
export default function CalendarRoute() {
  return SHOWS_PHONE_LAYOUT ? <CalendarScreen /> : <Redirect href="/customers" />;
}
