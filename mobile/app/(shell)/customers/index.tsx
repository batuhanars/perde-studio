import { SHOWS_PHONE_LAYOUT } from '../../../src/lib/deviceLayout';
import { CustomersScreen } from '../../../src/screens/customers/CustomersScreen';
import { JobsScreen } from '../../../src/screens/phone/jobs/JobsScreen';

/**
 * Müşteri listesi route'u (Sipariş Akışı Tur 1b). Eskiden `app/customers.tsx`
 * idi — kabuk paylaşımı için `app/(shell)/` route grubuna taşındı (Fiyat Tur P2),
 * bkz. o dosyanın JSDoc'u. Kök route (`/`) artık buraya `Redirect` ediyor
 * (contract §3: "açılış ekranı müşteri listesi olur").
 */
export default function CustomersIndex() {
  return SHOWS_PHONE_LAYOUT ? <JobsScreen /> : <CustomersScreen />;
}
