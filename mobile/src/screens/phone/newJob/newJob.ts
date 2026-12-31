
import type { Customer } from '@shared/domain/customer';
import { AppAlert } from '../../../store/alertStore';
import { MESSAGES } from '../../../lib/messages';
import { withCustomerMessage } from '../../../store/actionMessages';
import { useCustomerStore } from '../../../store/customerStore';
import { useMeasurementStore } from '../../../store/measurementStore';

/** Yeni iş; yazım kapalıysa (salt okunur hesap) `null`. İş yalnız burada, müşteri belli olduktan sonra açılır. */
export function startJob(customerId: string): string | null {
  const id = useMeasurementStore.getState().createOrder(customerId);
  return id === '' ? null : id;
}

export function startJobForNewCustomer(input: { name: string; phone: string; address: string }): string | null {
  const customerId = withCustomerMessage(MESSAGES.customerAdded, () => useCustomerStore.getState().addCustomer(input));
  return customerId === null ? null : startJob(customerId);
}

/** Kayıtlı müşteri seçilince onay: vazgeçilirse ortada boş iş kalmaz. */
export function confirmNewJob(customer: Pick<Customer, 'id' | 'name' | 'phone'>, onOpened: (orderId: string) => void): void {
  AppAlert.alert(`${customer.name} için yeni iş açılsın mı?`, customer.phone ?? undefined, [
    { text: 'Vazgeç', style: 'cancel' },
    {
      text: 'İş Aç',
      onPress: () => {
        const orderId = startJob(customer.id);
        if (orderId !== null) onOpened(orderId);
      },
    },
  ]);
}
