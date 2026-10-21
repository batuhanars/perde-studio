import { useLocalSearchParams } from 'expo-router';

import { CustomerDetailScreen } from '../../../src/screens/customers/CustomerDetailScreen';

/**
 * Müşteri detay route'u (Sipariş Akışı Tur 1b, contract §7b). `id`
 * `CustomerGrid`in kartından ve `NewCustomerBox`un "Yeni Müşteri" kaydından
 * `router.push`la geliyor.
 */
export default function CustomerDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <CustomerDetailScreen customerId={id} />;
}
