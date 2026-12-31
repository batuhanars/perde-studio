import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import type { Order } from '@shared/domain/order';
import { orderMissingRows, type OrderMissingRow } from '@shared/domain/orderMissing';
import { AppAlert } from '../../../store/alertStore';
import { ORDER_MESSAGES } from '../../../lib/messages';
import { withOrderMessage } from '../../../store/actionMessages';
import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import { useCatalogStore } from '../../../store/catalogStore';
import { useMeasurementStore } from '../../../store/measurementStore';
import { TOUCH } from '../../../theme/layout';
import { BottomSheet } from '../BottomSheet';
import { PhoneButton } from '../PhoneButton';
import { ENTER_SHOP_INFO, SHOP_INFO_HREF, SHOP_NAME_MISSING } from '../shopName';

interface JobCompleteProps {
  order: Order;
  /** Tutuş başkasında: düğme pasif. */
  held: boolean;
  /** Eksik satırına dokununca o pencere ya da ürün açılır. */
  onOpenMissing: (row: OrderMissingRow) => void;
  /** Sipariş onaylandı ve belge hazırlanabilir: teklif açılır. */
  onCompleted: () => void;
}

function rowTexts({ place, label, sizes, prices }: OrderMissingRow) {
  const title = label ?? `Pencere ${place?.windowNumber ?? ''}`;
  const where = place === null ? 'Aksesuar' : label === null ? place.roomName : `${place.roomName}, Pencere ${place.windowNumber}`;
  const missing = sizes > 0 && prices > 0 ? 'Ölçü ve fiyat eksik' : sizes > 0 ? 'Ölçü eksik' : 'Fiyat eksik';
  return { title, where, missing };
}

/** Siparişi Onayla ve Teklifi Gönder: eksik varsa önce yeriyle gösterilir, "Yine de Onayla" vardır. */
export function JobComplete({ order, held, onOpenMissing, onCompleted }: JobCompleteProps) {
  const router = useRouter();
  const [listOpen, setListOpen] = useState(false);
  const missing = orderMissingRows(order);

  function finish() {
    setListOpen(false);
    withOrderMessage(order.id, ORDER_MESSAGES.orderCompleted, () => useMeasurementStore.getState().lockOrder(order.id, new Date().toISOString()));
    const locked = useMeasurementStore.getState().orders.find((candidate) => candidate.id === order.id)?.lockedAt;
    if (locked === null || locked === undefined) return; // yazım kapandıysa iş açık kalır
    if (useCatalogStore.getState().settings.shopName !== null) {
      onCompleted();
      return;
    }
    AppAlert.alert('Firma adı eksik', SHOP_NAME_MISSING, [
      { text: 'Kapat', style: 'cancel' },
      { text: ENTER_SHOP_INFO, onPress: () => router.push(SHOP_INFO_HREF as never) },
    ]);
  }

  return (
    <View className="gap-1.5">
      <PhoneButton
        label="Siparişi Onayla ve Teklifi Gönder"
        wrap
        disabled={held}
        onPress={() => (missing.length > 0 ? setListOpen(true) : finish())}
      />
      {held && <AppText variant="subtitle">İş başka yerde düzenleniyor.</AppText>}
      {listOpen && (
        <BottomSheet title="Eksikler Var" onClose={() => setListOpen(false)}>
          <AppText variant="subtitle">Dokunup tamamlayabilir ya da böyle bırakabilirsiniz. Fiyatı eksik satırlar toplama girmez.</AppText>
          <View>
            {missing.map((row) => {
              const texts = rowTexts(row);
              return (
                <Pressable
                  key={row.key}
                  onPress={() => {
                    setListOpen(false);
                    onOpenMissing(row);
                  }}
                  disabled={row.place === null}
                  accessibilityRole={row.place === null ? 'text' : 'button'}
                  accessibilityLabel={`${texts.title}, ${texts.where}, ${texts.missing}`}
                  className="flex-row items-center gap-2 border-b border-line py-2"
                  style={{ minHeight: TOUCH.buttonMin }}
                >
                  <View className="flex-1">
                    <AppText className="font-sans-bold text-[16px]">{texts.title}</AppText>
                    <AppText variant="subtitle">{texts.where}</AppText>
                  </View>
                  <AppText className="shrink font-sans-semibold text-[14px] text-eksik-dark">{texts.missing}</AppText>
                  {row.place !== null && <MaterialIcons name="chevron-right" size={20} className="text-text-muted" />}
                </Pressable>
              );
            })}
          </View>
          <PhoneButton label="Yine de Onayla" disabled={held} onPress={finish} />
        </BottomSheet>
      )}
    </View>
  );
}
