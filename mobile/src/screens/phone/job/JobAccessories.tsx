import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { fabricUnitLabel } from '@shared/domain/catalog';
import type { Order, OrderItem } from '@shared/domain/order';
import { GIFT_LABEL, isGift, itemTotal } from '@shared/domain/orderSummary';
import { formatMoney, formatQuantityNumber } from '@shared/domain/pricing';
import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import { MESSAGES } from '../../../lib/messages';
import { withOrderMessage } from '../../../store/actionMessages';
import { AppAlert } from '../../../store/alertStore';
import { useMeasurementStore } from '../../../store/measurementStore';
import { TOUCH } from '../../../theme/layout';
import { AccessoryFormBox } from '../../summary/AccessoryFormBox';
import { SupplyFrozenContext, SupplyStatusChip } from '../../summary/SupplyStatusChip';
import { PhoneButton } from '../PhoneButton';
import { JobSection } from './JobSection';

function detailText(item: OrderItem): string {
  const quantity = `${formatQuantityNumber(item.quantity)} ${fabricUnitLabel(item.unit)}`;
  if (isGift(item)) return `${quantity} · ${GIFT_LABEL}`;
  const total = itemTotal(item);
  return `${quantity} · ${total === null ? 'Fiyat girilmedi' : formatMoney(total)}`;
}

interface JobAccessoriesProps {
  order: Order;
  /** Kalem eklenir, düzeltilir, silinir (tablet kuralı: onaylı işte kapalı). */
  editable: boolean;
  /** Ürün durumu değişmez. */
  frozen: boolean;
}

/** Aksesuarlar: tabletin `AccessoryGroup`u; aynı form ve store eylemleri. Satıra dokununca kalem düzeltilir. */
export function JobAccessories({ order, editable, frozen }: JobAccessoriesProps) {
  const [form, setForm] = useState<{ item: OrderItem | null } | null>(null);
  if (order.items.length === 0 && !editable) return null;

  function confirmRemove(item: OrderItem) {
    AppAlert.alert('Kalem silinsin mi?', `${item.name} işten kalkar.`, [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Sil',
        style: 'destructive',
        onPress: () => withOrderMessage(order.id, MESSAGES.accessoryDeleted, () => useMeasurementStore.getState().removeOrderItem(order.id, item.id)),
      },
    ]);
  }

  return (
    <SupplyFrozenContext.Provider value={frozen}>
      <JobSection title="Aksesuarlar">
        {order.items.length > 0 && (
          <View>
            {order.items.map((item) => (
              <View key={item.id} className="flex-row flex-wrap items-center justify-between gap-2 border-b border-line py-2.5">
                <Pressable
                  onPress={editable ? () => setForm({ item }) : undefined}
                  disabled={!editable}
                  accessibilityRole={editable ? 'button' : 'text'}
                  accessibilityHint={editable ? 'Kalemi düzenle' : undefined}
                  className="flex-1 justify-center"
                  style={{ flexBasis: '45%', minHeight: editable ? TOUCH.rowMin : undefined }}
                >
                  <AppText className="font-sans-bold text-[16px]">{item.name}</AppText>
                  <AppText variant="subtitle">{detailText(item)}</AppText>
                </Pressable>
                <SupplyStatusChip
                  label={item.name}
                  status={item.supplyStatus}
                  onSelect={(status) => useMeasurementStore.getState().setSupplyStatus(order.id, { kind: 'item', itemId: item.id }, status)}
                />
                {editable && (
                  <Pressable
                    onPress={() => confirmRemove(item)}
                    accessibilityRole="button"
                    accessibilityLabel={`${item.name}, sil`}
                    className="items-center justify-center"
                    style={{ width: TOUCH.rowMin, height: TOUCH.rowMin }}
                  >
                    <MaterialIcons name="delete" size={20} className="text-text-secondary" />
                  </Pressable>
                )}
              </View>
            ))}
          </View>
        )}
        {editable && <PhoneButton label="+ Kalem Ekle" tone="dashed" onPress={() => setForm({ item: null })} />}
      </JobSection>
      <AccessoryFormBox visible={editable && form !== null} orderId={order.id} item={form?.item ?? null} onClose={() => setForm(null)} />
    </SupplyFrozenContext.Provider>
  );
}
