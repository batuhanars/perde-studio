import { Redirect } from 'expo-router';

import { SHOWS_PHONE_LAYOUT } from '../../../src/lib/deviceLayout';
import { ContractPage } from '../../../src/screens/phone/settings/ContractPage';

/** Telefonun ayar alt sayfası; tablette Ayarlar sekmelerine döner. */
export default function Route() {
  return SHOWS_PHONE_LAYOUT ? <ContractPage /> : <Redirect href="/settings" />;
}
