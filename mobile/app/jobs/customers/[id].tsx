import { Redirect, useLocalSearchParams } from 'expo-router';

import { SHOWS_PHONE_LAYOUT } from '../../../src/lib/deviceLayout';
import { PhoneCustomerScreen } from '../../../src/screens/phone/customers/PhoneCustomerScreen';
import { useCustomerStore } from '../../../src/store/customerStore';

/** Telefonda müşteri sayfası. Silinmiş müşteride işler listesine döner. */
export default function PhoneCustomer() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const customer = useCustomerStore((state) => state.customers.find((candidate) => candidate.id === id));
  if (!SHOWS_PHONE_LAYOUT) return <Redirect href={`/customers/${id}`} />;
  if (customer === undefined) return <Redirect href="/customers" />;
  return <PhoneCustomerScreen key={customer.id} customer={customer} />;
}
