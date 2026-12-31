import { Redirect } from 'expo-router';

import { SHOWS_PHONE_LAYOUT } from '../src/lib/deviceLayout';
import { PhoneSetupScreen } from '../src/screens/phone/setup/PhoneSetupScreen';

/** İlk kurulum (`/setup`): bugün yalnız telefonda. */
export default function SetupRoute() {
  return SHOWS_PHONE_LAYOUT ? <PhoneSetupScreen /> : <Redirect href="/" />;
}
