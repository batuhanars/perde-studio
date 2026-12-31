import { useRouter } from 'expo-router';
import { View } from 'react-native';

import { MESSAGES } from '../../../lib/messages';
import { withCustomerMessage } from '../../../store/actionMessages';
import { useAccountReadOnly } from '../../../store/authStore';
import { useCustomerStore } from '../../../store/customerStore';
import { CustomerList } from '../newJob/CustomerList';
import { PhoneHeader } from '../PhoneHeader';
import { customerHref } from './customerHref';

/** Telefonun müşteri listesi (Ayarlar > Müşteriler): işi olmayan müşteriye de buradan ulaşılır. */
export function PhoneCustomersScreen() {
  const router = useRouter();
  const readOnly = useAccountReadOnly();
  const open = (id: string) => router.push(customerHref(id));

  return (
    <View className="flex-1 bg-surface">
      <PhoneHeader title="Müşteriler" onBack={() => router.back()} />
      <CustomerList
        onPick={(customer) => open(customer.id)}
        createLabel="Kaydet"
        onCreate={
          readOnly
            ? undefined
            : (input) => {
                const id = withCustomerMessage(MESSAGES.customerAdded, () => useCustomerStore.getState().addCustomer(input));
                if (id === null) return false;
                open(id);
                return true;
              }
        }
      />
    </View>
  );
}
