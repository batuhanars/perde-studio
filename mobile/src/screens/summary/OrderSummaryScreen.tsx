import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppAlert } from '../../store/alertStore';
import { MESSAGES } from '../../lib/messages';
import { withOrderMessage } from '../../store/actionMessages';
import { confirmUncancelOrder, confirmUnlockOrder } from '../../components/shared/confirmOrderLock';
import { CancelledStrip } from '../../components/shared/CancelledStrip';
import { EditHoldStrip } from '../../components/shared/EditHoldStrip';
import { HoldPanel } from '../../components/shared/HoldPanel';
import { LockedStrip } from '../../components/shared/LockedStrip';
import { InstallationPanel } from '../../components/shared/InstallationPanel';
import { ActionMenu } from '../../components/shared/ActionMenu';
import type { Rect } from '../../components/shared/keypadPosition';
import { AppText } from '../../components/ui/AppText';
import { cancelledLabel, isOrderCancelled, isOrderLocked, lockedLabel, type Order, type OrderItem } from '@shared/domain/order';
import { orderSupplyCounts } from '@shared/domain/supplyStatus';
import { accessoriesLabel, orderMoney, orderSummaryNotIncludedGroups, orderSummaryRows, orderWarningText, summarySubtitle } from '@shared/domain/orderSummary';
import { useEditHolder } from '../../store/editHoldStore';
import { useAccountReadOnly } from '../../store/authStore';
import { useCatalogStore } from '../../store/catalogStore';
import { useCustomerStore } from '../../store/customerStore';
import { useMeasurementStore } from '../../store/measurementStore';
import { clampWidth, LAYOUT, SCREEN_BOTTOM_GAP, SUMMARY_STACK_BELOW, withBottomInset } from '../../theme/layout';
import { AccessoryFormBox } from './AccessoryFormBox';
import { AccessoryGroup } from './AccessoryGroup';
import { MoneyCard } from './MoneyCard';
import { OrderActions } from './OrderActions';
import { OrderNoteCard } from './OrderNoteCard';
import { NotIncludedCard, RoomGroupCard } from './RoomGroupCard';
import { SupplyFrozenContext } from './SupplyStatusChip';
import { SupplyStrip } from './SupplyStrip';
import { SummaryTopBar } from './SummaryTopBar';
import { WarningStrip } from './WarningStrip';
import { ReopenedNotice } from '../../components/shared/ReopenedNotice';
import { contractReopenNotice } from '@shared/domain/contract';

/** Aksesuar formu durumu: kapalı / yeni kalem / mevcut kalemi düzenle. */
type FormState = { kind: 'closed' } | { kind: 'new' } | { kind: 'edit'; item: OrderItem };

/**
 * Sipariş Özeti ekranı (F1-7, Sipariş Özeti contract Ö5-Ö7). Domain state
 * `measurementStore`da; bu dosya compose eder. Satırlar ve toplamlar saf
 * fonksiyonlardan türer (`orderSummaryRows`, `orderMoney`), hiçbiri saklanmaz.
 *
 * Düzen: üstte başlık + (varsa) uyarı şeridi; gövde iki sütun: solda
 * kaydırılabilir oda grupları + aksesuar grubu, sağda sabit (kendi içinde
 * kaydırılan) "TUTAR ÖZETİ" kartı. Ekran genişliği `SUMMARY_STACK_BELOW`
 * altına düşerse kart oda listesinin altına iner ve tek kaydırma alanı olur.
 *
 * Onay (Sipariş Kilit L2): tutar kartında "Siparişi Onayla" / "İşi
 * Düzenlemeye Aç" (`MoneyCard`). Onaylıyken kehribar şerit yerine yeşil
 * `LockedStrip`, iskonto ve aksesuar düzenleme kapalı. Belge düğmeleri (Teklif, Föy,
 * Sözleşme) içeriği olan işte kartta (`DocumentButtons`). Montaj bölümü kartın üstünde.
 */
export function OrderSummaryScreen({ order }: { order: Order }) {
  const router = useRouter();
  const { width: screenWidth } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const fabrics = useCatalogStore((state) => state.fabrics);
  const pleatTypes = useCatalogStore((state) => state.pleatTypes);
  const variants = useCatalogStore((state) => state.productVariants);
  const customerName = useCustomerStore(
    (state) => state.customers.find((candidate) => candidate.id === order.customerId)?.name ?? null
  );
  const setDeliveryDate = useMeasurementStore((state) => state.setDeliveryDate);
  const setOrderDate = useMeasurementStore((state) => state.setOrderDate);
  const setOrderNote = useMeasurementStore((state) => state.setOrderNote);
  const removeOrderItem = useMeasurementStore((state) => state.removeOrderItem);
  const setSupplyStatus = useMeasurementStore((state) => state.setSupplyStatus);
  const markAllOrdered = useMeasurementStore((state) => state.markAllOrdered);

  const reopenNotice = contractReopenNotice(order.contract);
  const [form, setForm] = useState<FormState>({ kind: 'closed' });
  const [menu, setMenu] = useState<{ item: OrderItem; anchor: Rect } | null>(null);

  const groups = useMemo(() => orderSummaryRows(order, fabrics, pleatTypes, variants), [order, fabrics, pleatTypes, variants]);
  const notIncluded = useMemo(() => orderSummaryNotIncludedGroups(order, fabrics, pleatTypes, variants), [order, fabrics, pleatTypes, variants]);
  const money = orderMoney(order);
  const supplyCounts = useMemo(() => orderSupplyCounts(order), [order]);
  // Başka istemcide düzenlenen sipariş (Web D1) salt okunur hesapla aynı kapalı görünümü alır; asıl koruma store'da.
  const accountOnlyReadOnly = useAccountReadOnly();
  const editBlocked = useEditHolder(order.id) !== null;
  const accountReadOnly = accountOnlyReadOnly || editBlocked;
  const locked = isOrderLocked(order);
  const cancelled = isOrderCancelled(order); // Teslim Revize BE: iptal sipariş tamamen salt okunur
  const frozen = locked || cancelled || accountReadOnly; // kilitli/iptal sipariş ya da salt okunur hesap: aksesuar ve not düzenlenmez
  const cancelledText = cancelledLabel(order);
  const lockedText = lockedLabel(order);
  const warning = orderWarningText(order);
  const stacked = screenWidth < SUMMARY_STACK_BELOW;
  const cardWidth = clampWidth(screenWidth, LAYOUT.summaryCard);
  const bottomPadding = 24; // yalnız tasarım payı; sistem çubuğu payı kökte (Teslim X)

  function goBack() {
    // Doğrudan açıldıysa geri yığını boştur: işin müşterisine dönülür.
    if (router.canGoBack()) router.back();
    else router.replace(`/customers/${order.customerId}`);
  }

  /** "Ölçü" ve "Eksikleri Gör": tuval özetin üstüne açılır, geri dönünce özet kalır. */
  function openMeasurement() {
    router.push(`/orders/${order.id}/measurement?from=summary`);
  }

  function confirmRemove(item: OrderItem) {
    AppAlert.alert('Kalem silinsin mi?', `${item.name} işten kalkar.`, [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Sil', style: 'destructive', onPress: () => withOrderMessage(order.id, MESSAGES.accessoryDeleted, () => removeOrderItem(order.id, item.id)) },
    ]);
  }

  const listSection = (
    <View className="gap-4">
      {supplyCounts.total > 0 && <SupplyStrip counts={supplyCounts} onMarkAllOrdered={() => withOrderMessage(order.id, MESSAGES.supplyOrdered, () => markAllOrdered(order.id))} />}
      {groups.length === 0 && notIncluded.length === 0 ? (
        <View className="items-center justify-center rounded-[14px] border border-line-softer bg-white p-6">
          <AppText variant="subtitle" className="text-center text-[15px]">
            Bu işte henüz perde yok.
          </AppText>
        </View>
      ) : (
        groups.map((group) => (
          <RoomGroupCard
            key={group.roomId}
            group={group}
            onSupplyChange={(row, status) =>
              setSupplyStatus(
                order.id,
                row.addonId === null ? { kind: 'layer', layerId: row.layerId } : { kind: 'addon', layerId: row.layerId, addonId: row.addonId },
                status
              )
            }
          />
        ))
      )}
      <NotIncludedCard groups={notIncluded} />
      <AccessoryGroup
        items={order.items}
        subtotal={money.accessories}
        onAdd={() => setForm({ kind: 'new' })}
        onEdit={(item) => setForm({ kind: 'edit', item })}
        onOpenMenu={(item, anchor) => setMenu({ item, anchor })}
        onSupplyChange={(item, status) => setSupplyStatus(order.id, { kind: 'item', itemId: item.id }, status)}
        locked={frozen}
        label={accessoriesLabel(order)}
      />
      <OrderNoteCard note={order.note} locked={frozen} onChange={(text) => setOrderNote(order.id, text)} />
    </View>
  );

  return (
    <SupplyFrozenContext.Provider value={cancelled}>
    <View className="flex-1 bg-page" style={{ paddingBottom: withBottomInset(SCREEN_BOTTOM_GAP, insets.bottom) }}>
      <SummaryTopBar
        order={order}
        subtitle={summarySubtitle(customerName, order)}
        onBack={goBack}
        measureLabel={order.rooms.length === 0 && !frozen ? 'Ölçü Al' : 'Ölçü'}
        onOpenMeasurement={openMeasurement}
        onDeliveryDateChange={(stored) => setDeliveryDate(order.id, stored)}
        onOrderDateChange={(day) => setOrderDate(order.id, day)}
      />

      <EditHoldStrip orderId={order.id} />

      {cancelledText !== null ? (
        <CancelledStrip label={cancelledText} onUncancel={accountReadOnly ? undefined : () => confirmUncancelOrder(order)} />
      ) : lockedText !== null ? (
        <LockedStrip label={lockedText} onUnlock={accountReadOnly ? undefined : () => confirmUnlockOrder(order.id)} />
      ) : (
        warning !== null && <WarningStrip text={warning} onSeeMissing={openMeasurement} />
      )}

      <HoldPanel order={order} part="strip" />

      {reopenNotice !== null && <ReopenedNotice text={reopenNotice} strip />}

      {stacked ? (
        <ScrollView keyboardShouldPersistTaps="handled" className="flex-1" contentContainerClassName="gap-4 px-5 pt-4" contentContainerStyle={{ paddingBottom: bottomPadding }}>
          <OrderActions order={order} />
          <InstallationPanel order={order} card />
          {listSection}
          <MoneyCard order={order} />
        </ScrollView>
      ) : (
        <View className="min-h-0 flex-1 flex-row gap-4 px-5 pt-4">
          <ScrollView keyboardShouldPersistTaps="handled" className="min-w-0 flex-1" contentContainerStyle={{ paddingBottom: bottomPadding }}>
            {listSection}
          </ScrollView>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            style={{ width: cardWidth, flexGrow: 0, flexShrink: 0 }}
            contentContainerStyle={{ gap: 16, paddingBottom: bottomPadding }}
          >
            <OrderActions order={order} />
            <InstallationPanel order={order} card />
            <MoneyCard order={order} />
          </ScrollView>
        </View>
      )}

      {menu !== null && (
        <ActionMenu
          anchorRect={menu.anchor}
          rows={[
            {
              label: 'Düzenle',
              icon: 'edit',
              onPress: () => {
                setMenu(null);
                setForm({ kind: 'edit', item: menu.item });
              },
            },
            {
              label: 'Sil',
              icon: 'delete',
              danger: true,
              onPress: () => {
                setMenu(null);
                confirmRemove(menu.item);
              },
            },
          ]}
          onClose={() => setMenu(null)}
        />
      )}

      <AccessoryFormBox
        visible={form.kind !== 'closed'}
        orderId={order.id}
        item={form.kind === 'edit' ? form.item : null}
        onClose={() => setForm({ kind: 'closed' })}
      />
    </View>
    </SupplyFrozenContext.Provider>
  );
}
