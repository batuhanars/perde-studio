import { useRouter } from 'expo-router';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { canCompleteJob, hasJobContent } from '@shared/domain/jobPage';
import {
  cancelledLabel,
  formatOrderDate,
  formatOrderNumber,
  isOrderCancelled,
  isOrderLockedOrCancelled,
  lockedLabel,
  type Order,
} from '@shared/domain/order';
import type { OrderMissingRow } from '@shared/domain/orderMissing';
import { BackButton } from '../../../components/shared/BackButton';
import { confirmCancelOrder, confirmUncancelOrder, confirmUnlockOrder } from '../../../components/shared/confirmOrderLock';
import { EditHoldStrip } from '../../../components/shared/EditHoldStrip';
import { HoldPanel } from '../../../components/shared/HoldPanel';
import { InstallationPanel } from '../../../components/shared/InstallationPanel';
import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import { ORDER_MESSAGES } from '../../../lib/messages';
import { withOrderMessage } from '../../../store/actionMessages';
import { useAccountReadOnly } from '../../../store/authStore';
import { useCustomerStore } from '../../../store/customerStore';
import { useEditHolder } from '../../../store/editHoldStore';
import { unarchiveOrder } from '../../../store/restoreFromArchive';
import { TOUCH, withBottomInset } from '../../../theme/layout';
import { requestArchiveOrder } from '../../archive/archiveFlow';
import { requestDeleteOrder } from '../../archive/deleteFlow';
import { OrderStatusBadge } from '../../customers/components/OrderStatusBadge';
import { SubscriptionStrip } from '../../shell/SubscriptionStrip';
import { customerHref } from '../customers/customerHref';
import { HeaderAction } from '../HeaderAction';
import { PhoneButton } from '../PhoneButton';
import { JobAccessories } from './JobAccessories';
import { JobComplete } from './JobComplete';
import { JobContact } from './JobContact';
import { JobDelivery } from './JobDelivery';
import { JobDocuments } from './JobDocuments';
import { JobMoney } from './JobMoney';
import { JobNote } from './JobNote';
import { JobRooms } from './JobRooms';
import { useJobDocuments } from './useJobDocuments';

/** Telefonun iş sayfası (panelin sade iş sayfası): bilgi verir, küçük işleri halleder. */
export function JobScreen({ order }: { order: Order }) {
  const router = useRouter();
  const { bottom } = useSafeAreaInsets();
  const customer = useCustomerStore((state) => state.customers.find((candidate) => candidate.id === order.customerId) ?? null);
  const accountReadOnly = useAccountReadOnly();
  const held = useEditHolder(order.id) !== null;
  const documents = useJobDocuments(order.id);

  const cancelled = isOrderCancelled(order);
  const archived = order.archivedAt !== null;
  const writable = !accountReadOnly && !held && !cancelled && !archived;
  /** Arşivle / Arşivden Çıkar / Sil: iptal edilmiş işte de açık (tablet kuralı). */
  const recordEditable = !accountReadOnly && !held;
  /** Aksesuar ve not: onaylı işte kapalı (tablet kuralı). */
  const contentEditable = writable && order.lockedAt === null;
  const open = !isOrderLockedOrCancelled(order) && !archived;
  const statusLine = cancelledLabel(order) ?? lockedLabel(order);
  const canComplete =
    !accountReadOnly && hasJobContent(order) && canCompleteJob(order, customer !== null && customer.archivedAt !== null);

  function leave() {
    if (router.canGoBack()) router.back();
    else router.replace('/customers');
  }

  function restore() {
    withOrderMessage(order.id, ORDER_MESSAGES.orderRestored, () => unarchiveOrder(order.id));
  }

  function openMeasure(focus = '') {
    router.push(`/orders/${order.id}/measurement?from=summary${focus}`);
  }

  function openMissing({ place, layerId }: OrderMissingRow) {
    if (place === null) return;
    openMeasure(layerId === null ? `&window=${place.windowId}` : `&product=${layerId}`);
  }

  // Boş ve yazılamayan işte görülecek ölçü yoktur.
  const measureLabel = order.rooms.length === 0 ? 'Ölçü Al' : open && !accountReadOnly ? 'Ölçüye Devam Et' : 'Ölçü';

  return (
    <View className="flex-1 bg-surface">
      <View className="flex-row items-center gap-2 border-b border-line bg-white px-3 py-2">
        <BackButton onPress={leave} />
        <Pressable
          onPress={customer === null ? undefined : () => router.push(customerHref(customer.id))}
          disabled={customer === null}
          accessibilityRole="button"
          accessibilityLabel={customer === null ? undefined : `${customer.name}, müşteri sayfası`}
          className="flex-1 justify-center"
          style={{ minHeight: TOUCH.buttonMin }}
        >
          <View className="flex-row items-center">
            <AppText numberOfLines={1} className="shrink font-sans-bold text-[19px]">
              {customer?.name ?? '—'}
            </AppText>
            {customer !== null && <MaterialIcons name="chevron-right" size={22} className="text-text-muted" />}
          </View>
          <AppText numberOfLines={1} variant="subtitle">
            {`İş ${formatOrderNumber(order.number)} · ${formatOrderDate(order.orderDate)}`}
          </AppText>
        </Pressable>
        {recordEditable && <HeaderAction icon="delete-outline" label="İşi Sil" danger onPress={() => requestDeleteOrder(order.id, leave)} />}
      </View>

      <SubscriptionStrip />
      <EditHoldStrip orderId={order.id} />
      <HoldPanel order={order} part="strip" />

      {/* Bu alanın içinden açılan pencereler (ödeme, sözleşme maddesi) de buna bağlı: yoksa klavye açıkken Kaydet'e ilk dokunuş yalnız klavyeyi kapatır. */}
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ gap: 20, padding: 16, paddingBottom: withBottomInset(16, bottom) }}
      >
        <View className="gap-2.5">
          <View className="flex-row flex-wrap items-center gap-2">
            <OrderStatusBadge order={order} />
            {archived && <AppText variant="subtitle">Arşivde</AppText>}
            {statusLine !== null && <AppText variant="subtitle">{statusLine}</AppText>}
          </View>
          {writable && order.lockedAt !== null && (
            <PhoneButton label="İşi Düzenlemeye Aç" tone="outline" onPress={() => confirmUnlockOrder(order.id)} />
          )}
          {cancelled && !accountReadOnly && !held && !archived && (
            <PhoneButton label="İptali Geri Al" tone="outline" onPress={() => confirmUncancelOrder(order)} />
          )}
          {archived && recordEditable && <PhoneButton label="Arşivden Çıkar" tone="outline" onPress={restore} />}
          {customer !== null && <JobContact customer={customer} />}
        </View>

        <View className="gap-3">
          {!archived && (order.rooms.length > 0 || (open && writable)) && (
            <PhoneButton icon="measure" label={measureLabel} tone={order.rooms.length === 0 ? 'primary' : 'outline'} onPress={() => openMeasure()} />
          )}
          {canComplete && (
            <JobComplete order={order} held={held} onOpenMissing={openMissing} onCompleted={() => void documents.open('quote')} />
          )}
          <HoldPanel order={order} part="button" />
        </View>

        <InstallationPanel order={order} />

        <JobMoney order={order} writable={writable} />
        <JobDocuments order={order} onOpen={(kind) => void documents.open(kind)} />
        <JobDelivery order={order} writable={writable} />
        <JobRooms order={order} frozen={cancelled || held || archived} />

        <JobAccessories order={order} editable={contentEditable} frozen={cancelled || held || archived} />
        <JobNote order={order} editable={contentEditable} />

        {/* Yanlışlıkla basılmasın diye sayfanın en altında, üstündeki bölümden ayrı durur (sahibi, 2026-12-31). */}
        {recordEditable && !archived && (
          <View className="mt-6 gap-3">
            <PhoneButton label="İşi Arşivle" tone="outline" onPress={() => requestArchiveOrder(order.id, leave)} />
            {writable && <PhoneButton label="İşi İptal Et" tone="danger" onPress={() => confirmCancelOrder(order)} />}
          </View>
        )}
      </ScrollView>

      {documents.preview}
    </View>
  );
}
