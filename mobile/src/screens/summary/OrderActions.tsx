import { Pressable, View } from 'react-native';

import { canCompleteJob } from '@shared/domain/jobPage';
import type { Order } from '@shared/domain/order';
import { confirmLockOrder } from '../../components/shared/confirmOrderLock';
import { HoldPanel } from '../../components/shared/HoldPanel';
import { AppText } from '../../components/ui/AppText';
import { useAccountReadOnly } from '../../store/authStore';
import { useCustomerStore } from '../../store/customerStore';
import { useEditHolder } from '../../store/editHoldStore';
import { TOUCH } from '../../theme/layout';

/**
 * İşin ana eylemleri, sağ sütunun en üstünde (telefonla aynı öncelik): açık işte "Siparişi Onayla" + "Beklemeye Al"
 * yan yana. Onaylı işte "İşi Düzenlemeye Aç" üst şerittedir, burada yinelenmez.
 */
export function OrderActions({ order }: { order: Order }) {
  const accountReadOnly = useAccountReadOnly();
  const editBlocked = useEditHolder(order.id) !== null;
  const customerArchived = useCustomerStore((state) =>
    state.customers.some((customer) => customer.id === order.customerId && customer.archivedAt !== null)
  );
  if (accountReadOnly || editBlocked || !canCompleteJob(order, customerArchived)) return null;

  return (
    <View className="flex-row flex-wrap gap-2.5">
      <Pressable
        onPress={() => confirmLockOrder(order)}
        accessibilityRole="button"
        accessibilityLabel="Siparişi Onayla"
        className="flex-grow items-center justify-center rounded-xl bg-primary px-4"
        style={{ minHeight: TOUCH.buttonMin }}
      >
        <AppText variant="body" className="font-sans-bold text-base text-white">
          Siparişi Onayla
        </AppText>
      </Pressable>
      <HoldPanel order={order} part="button" />
    </View>
  );
}
