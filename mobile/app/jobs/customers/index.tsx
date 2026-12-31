import { Redirect } from 'expo-router';

import { SHOWS_PHONE_LAYOUT } from '../../../src/lib/deviceLayout';
import { PhoneCustomersScreen } from '../../../src/screens/phone/customers/PhoneCustomersScreen';

/** Telefonda müşteri listesi. Tablette müşteriler `/customers`tadır. */
export default function PhoneCustomers() {
  return SHOWS_PHONE_LAYOUT ? <PhoneCustomersScreen /> : <Redirect href="/customers" />;
}
