import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { compareOrdersNewestFirst } from '@shared/domain/archiveSearch';
import type { Customer } from '@shared/domain/customer';
import { activeOrders } from '@shared/domain/order';
import { AppText } from '../../../components/ui/AppText';
import { MESSAGES } from '../../../lib/messages';
import { withCustomerMessage } from '../../../store/actionMessages';
import { useAccountReadOnly } from '../../../store/authStore';
import { useCustomerStore } from '../../../store/customerStore';
import { useMeasurementStore } from '../../../store/measurementStore';
import { unarchiveCustomer } from '../../../store/restoreFromArchive';
import { requestArchiveCustomer } from '../../archive/archiveFlow';
import { requestDeleteCustomer } from '../../archive/deleteFlow';
import { HeaderAction } from '../HeaderAction';
import { JobContact } from '../job/JobContact';
import { JobRow } from '../jobs/JobRow';
import { confirmNewJob } from '../newJob/newJob';
import { NewCustomerSheet } from '../newJob/NewCustomerSheet';
import { PhoneButton } from '../PhoneButton';
import { PhoneSubPage } from '../PhoneSubPage';

function InfoLine({ label, value }: { label: string; value: string }) {
  return (
    <View>
      <AppText variant="label">{label}</AppText>
      <AppText className="font-sans-medium text-[16px]">{value}</AppText>
    </View>
  );
}

/** Telefonun müşteri sayfası: bilgiler, iletişim, işleri; düzenle, sil, arşivle. */
export function PhoneCustomerScreen({ customer }: { customer: Customer }) {
  const router = useRouter();
  const readOnly = useAccountReadOnly();
  const allOrders = useMeasurementStore((state) => state.orders);
  const [editing, setEditing] = useState(false);
  const archived = customer.archivedAt !== null;

  // Arşivdeki müşteride bütün işleri görünür; aktif müşterinin arşivlenmiş işi Arşiv sayfasındadır (panel kuralı).
  const orders = useMemo(() => {
    const own = allOrders.filter((order) => order.customerId === customer.id);
    return (archived ? own : activeOrders(own)).slice().sort(compareOrdersNewestFirst);
  }, [allOrders, customer.id, archived]);

  const leave = () => router.back();

  return (
    <PhoneSubPage
      title={customer.name}
      actions={
        !readOnly && (
          <>
            {!archived && <HeaderAction icon="edit" label="Müşteriyi Düzenle" onPress={() => setEditing(true)} />}
            <HeaderAction icon="delete-outline" label="Müşteriyi Sil" danger onPress={() => requestDeleteCustomer(customer.id, leave)} />
          </>
        )
      }
    >
      {archived && <AppText variant="subtitle">Arşivde</AppText>}
      <View className="gap-3 rounded-xl border border-line bg-white p-3.5">
        <InfoLine label="Telefon" value={customer.phone ?? '—'} />
        <InfoLine label="Adres" value={customer.address ?? 'Adres girilmedi'} />
      </View>
      <JobContact customer={customer} />

      <View className="mt-3 gap-2.5">
        <AppText variant="label">{`İşler · ${orders.length}`}</AppText>
        {!readOnly && !archived && (
          <PhoneButton
            icon="newJob"
            label="Yeni İş"
            tone="outline"
            onPress={() => confirmNewJob(customer, (orderId) => router.push(`/orders/${orderId}/measurement`))}
          />
        )}
        {orders.map((order) => (
          <JobRow key={order.id} order={order} onPress={() => router.push(`/orders/${order.id}/summary`)} />
        ))}
        {orders.length === 0 && <AppText variant="subtitle">Bu müşterinin işi yok.</AppText>}
      </View>

      {!readOnly && (
        <View className="mt-6">
          {archived ? (
            <PhoneButton
              label="Arşivden Çıkar"
              tone="outline"
              onPress={() => withCustomerMessage(MESSAGES.customerRestored, () => unarchiveCustomer(customer.id))}
            />
          ) : (
            <PhoneButton label="Müşteriyi Arşivle" tone="outline" onPress={() => requestArchiveCustomer(customer.id, leave)} />
          )}
        </View>
      )}

      {editing && (
        <NewCustomerSheet
          title="Müşteri Bilgileri"
          initialName={customer.name}
          initialPhone={customer.phone ?? ''}
          initialAddress={customer.address ?? ''}
          submitLabel="Kaydet"
          onClose={() => setEditing(false)}
          onSubmit={(input) => {
            const saved = withCustomerMessage(MESSAGES.customerSaved, () => useCustomerStore.getState().updateCustomer(customer.id, input));
            if (saved) setEditing(false);
          }}
        />
      )}
    </PhoneSubPage>
  );
}
