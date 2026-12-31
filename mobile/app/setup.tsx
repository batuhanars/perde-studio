import { SHOWS_PHONE_LAYOUT } from '../src/lib/deviceLayout';
import { PhoneSetupScreen } from '../src/screens/phone/setup/PhoneSetupScreen';
import { TabletSetupScreen } from '../src/screens/setup/tablet/TabletSetupScreen';

/** İlk kurulum (`/setup`): telefonun ve tabletin kendi ekranı, mantık ortak. */
export default function SetupRoute() {
  return SHOWS_PHONE_LAYOUT ? <PhoneSetupScreen /> : <TabletSetupScreen />;
}
