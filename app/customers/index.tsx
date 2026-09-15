import { CustomersScreen } from '../../src/screens/customers/CustomersScreen';

/**
 * Müşteri listesi route'u (Sipariş Akışı Tur 1b). Eskiden `app/customers.tsx`
 * idi — kabuk paylaşımı için `app/customers/_layout.tsx` altına taşındı,
 * bkz. o dosyanın JSDoc'u. Kök route (`/`) artık buraya `Redirect` ediyor
 * (contract §3: "açılış ekranı müşteri listesi olur").
 */
export default function CustomersIndex() {
  return <CustomersScreen />;
}
