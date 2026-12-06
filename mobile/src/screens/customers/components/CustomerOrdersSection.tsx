import { Pressable, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import { useAccountReadOnly } from '../../../store/authStore';
import { formatOrderDate, mostRecentOrderDate } from '../../../domain/order';
import type { Order } from '../../../domain/order';
import { OrderTable } from './OrderTable';

/** Boş durumdaki kesikli "+ Yeni Sipariş" düğmesinin yüksekliği — `EmptyCustomersState`teki aynı ölçü (G10h kalıbı). */
const EMPTY_ADD_ORDER_BUTTON_HEIGHT = 54;

interface CustomerOrdersSectionProps {
  orders: Order[];
  /** Bir sipariş satırına dokununca (contract §7b: "o siparişin ölçü ekranını açar"). */
  onPressOrder: (orderId: string) => void;
  /** "+ Yeni Sipariş" — hem boş durumdaki kesikli düğme hem (Tur 1c'de) üst şeritteki düğmeyle aynı davranış (contract §7c). */
  onAddOrder: () => void;
  /** Sipariş satırı ⋮ → "Arşivle" (Kalıcılık contract §6c); onay çağıranda. */
  onArchiveOrder: (orderId: string) => void;
  /** Sipariş satırı ⋮ → "Kalıcı Olarak Sil" (Teslim S1b); onay çağıranda. */
  onDeleteOrder: (orderId: string) => void;
}

/**
 * Sipariş bölümü (F1-2, Sipariş Akışı Tur 1c-2, contract §7b). Tur 1b'de
 * yalnız başlık + boş durum metniydi (`Order` tipi yoktu); artık gerçek
 * sipariş listesini gösteriyor — **ölçü listesi değil sipariş listesi**.
 *
 * **Başlık satırı** (contract §7b): solda "Siparişler · N", sağda "Son
 * sipariş GG.AA.YYYY" — ama yalnız N>0 iken (contract §7c-2/4: "hiç sipariş
 * yokken 'Son sipariş …' çizilmez"). `mostRecentOrderDate` bu kararı saf
 * fonksiyondan veriyor, burada `orders.length` ayrıca kontrol edilmiyor
 * (`null` dönüşü zaten "gösterme" anlamına geliyor, aynı bilgi iki yerde
 * tutulmaz).
 *
 * **Boş durum** (contract §7b): tablo yerine mesaj + kesikli "+ Yeni
 * Sipariş" — `EmptyCustomersState`in aynı görsel dili (kesikli kenarlık,
 * `MaterialIcons` `add`).
 */
export function CustomerOrdersSection({ orders, onPressOrder, onAddOrder, onArchiveOrder, onDeleteOrder }: CustomerOrdersSectionProps) {
  const readOnly = useAccountReadOnly();
  const lastOrderDate = mostRecentOrderDate(orders);

  return (
    <View className="gap-3 px-6 pb-8 pt-6">
      <View className="flex-row items-center justify-between">
        <AppText variant="label" className="font-sans-bold">
          {`Siparişler · ${orders.length}`}
        </AppText>

        {lastOrderDate !== null && (
          <AppText variant="body" className="font-sans-semibold text-sm text-text-label">
            {`Son sipariş ${formatOrderDate(lastOrderDate)}`}
          </AppText>
        )}
      </View>

      {orders.length === 0 ? (
        <View className="items-center justify-center gap-4 rounded-[14px] border border-line-softer bg-white py-10">
          <AppText variant="body" className="font-sans-medium text-[15px] text-text-muted">
            Bu müşterinin siparişi yok.
          </AppText>

          {!readOnly && (
          <Pressable
            onPress={onAddOrder}
            accessibilityLabel="Yeni Sipariş"
            className="flex-row items-center justify-center gap-2 rounded-xl border-2 border-dashed border-add-border bg-add-bg px-6"
            style={{ height: EMPTY_ADD_ORDER_BUTTON_HEIGHT }}
          >
            <MaterialIcons name="add" size={20} className="text-primary-dark" />
            <AppText variant="body" className="font-sans-bold text-[17px] text-primary-dark">
              Yeni Sipariş
            </AppText>
          </Pressable>
          )}
        </View>
      ) : (
        <OrderTable orders={orders} onPressOrder={onPressOrder} onArchiveOrder={onArchiveOrder} onDeleteOrder={onDeleteOrder} />
      )}
    </View>
  );
}
