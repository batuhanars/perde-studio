import { SHOWS_PHONE_LAYOUT } from '../../../src/lib/deviceLayout';
import { TabletCalendarScreen } from '../../../src/screens/calendar/TabletCalendarScreen';
import { CalendarScreen } from '../../../src/screens/phone/calendar/CalendarScreen';

/** Takvim (`/calendar`): telefonda sekme, tablette sol menüdeki ay görünümü. */
export default function CalendarRoute() {
  return SHOWS_PHONE_LAYOUT ? <CalendarScreen /> : <TabletCalendarScreen />;
}
