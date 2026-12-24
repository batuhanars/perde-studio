import { useDeferredValue, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { AddButton } from '../../../components/shared/AddButton';
import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import { useAccountReadOnly } from '../../../store/authStore';
import { useCatalogStore } from '../../../store/catalogStore';
import { buildFabricLabelMap } from '@shared/domain/archiveSearch';
import {
  CUSTOMER_JOBS_NO_MATCH,
  CUSTOMER_JOBS_SEARCH_PLACEHOLDER,
  EMPTY_CUSTOMER_JOBS_FILTER,
  customerJobsCount,
  customerJobsView,
} from '@shared/domain/customerJobsFilter';
import { TOUCH } from '../../../theme/layout';
import { formatOrderDate, mostRecentOrderDate } from '@shared/domain/order';
import type { Order } from '@shared/domain/order';
import { SEARCH_FIELD_MIN_WIDTH, SearchField } from './CustomerSearchParts';
import { OrderTable } from './OrderTable';
import { StatusFilterButton } from './StatusFilterButton';

/** Boş durumdaki kesikli "+ Yeni Sipariş" düğmesinin yüksekliği — `EmptyCustomersState`teki aynı ölçü (G10h kalıbı). */
const EMPTY_ADD_ORDER_BUTTON_HEIGHT = 54;

interface CustomerOrdersSectionProps {
  orders: Order[];
  /** Bir sipariş satırına dokununca (contract §7b: "o siparişin ölçü ekranını açar"). */
  onPressOrder: (orderId: string) => void;
  /** "+ Yeni İş": iş varken başlık satırının sağında, iş yokken boş durumdaki kesikli düğme. */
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
 *
 * **Arama ve durum süzmesi** (iş sayısı 5'i aşınca, `customerJobsView`): süzme durumu bu component'indir; çağıran
 * `key={customerId}` verir, başka müşteride sıfırlanır.
 */
export function CustomerOrdersSection({ orders, onPressOrder, onAddOrder, onArchiveOrder, onDeleteOrder }: CustomerOrdersSectionProps) {
  const readOnly = useAccountReadOnly();
  const lastOrderDate = mostRecentOrderDate(orders);

  const fabrics = useCatalogStore((state) => state.fabrics);
  const fabricLabels = useMemo(() => buildFabricLabelMap(fabrics), [fabrics]);
  const [filter, setFilter] = useState(EMPTY_CUSTOMER_JOBS_FILTER);
  // Kutu her tuşta hemen güncellenir, liste ertelenmiş sorguyla süzülür (müşteri aramasıyla aynı desen).
  const query = useDeferredValue(filter.query);
  const view = customerJobsView(orders, { query, status: filter.status }, fabricLabels);
  // Çubuk kalkınca (iş silindi/arşivlendi) süzme de sıfırlanır: sayı yeniden artınca eski arama geri gelmez.
  if (!view.showFilter && filter !== EMPTY_CUSTOMER_JOBS_FILTER) setFilter(EMPTY_CUSTOMER_JOBS_FILTER);

  return (
    <View className="gap-3 px-6 pb-8 pt-6">
      <View className="flex-row items-center gap-4">
        <AppText variant="label" className="font-sans-bold">
          {`İşler · ${customerJobsCount(view, orders.length)}`}
        </AppText>

        {lastOrderDate !== null && (
          <AppText variant="body" className="font-sans-semibold text-sm text-text-label">
            {`Son iş ${formatOrderDate(lastOrderDate)}`}
          </AppText>
        )}

        <View className="flex-1" />
        {!readOnly && orders.length > 0 && <AddButton label="Yeni İş" onPress={onAddOrder} />}
      </View>

      {view.showFilter && (
        // Durum seçicisi aramanın yanında: klavye açıkken ilk sonuç görünür kalır.
        <View className="flex-row flex-wrap items-center gap-3">
          <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: SEARCH_FIELD_MIN_WIDTH }}>
            <SearchField
              query={filter.query}
              onQueryChange={(text) => setFilter((current) => ({ ...current, query: text }))}
              placeholder={CUSTOMER_JOBS_SEARCH_PLACEHOLDER}
            />
          </View>
          <StatusFilterButton
            status={filter.status}
            onStatusChange={(status) => setFilter((current) => ({ ...current, status }))}
            height={TOUCH.fieldHeight}
          />
        </View>
      )}

      {orders.length === 0 ? (
        <View className="items-center justify-center gap-4 rounded-[14px] border border-line-softer bg-white py-10">
          <AppText variant="body" className="font-sans-medium text-[15px] text-text-muted">
            Bu müşterinin işi yok.
          </AppText>

          {!readOnly && (
          <Pressable
            onPress={onAddOrder}
            accessibilityLabel="Yeni İş"
            className="flex-row items-center justify-center gap-2 rounded-xl border-2 border-dashed border-add-border bg-add-bg px-6"
            style={{ height: EMPTY_ADD_ORDER_BUTTON_HEIGHT }}
          >
            <MaterialIcons name="add" size={20} className="text-primary-dark" />
            <AppText variant="body" className="font-sans-bold text-[17px] text-primary-dark">
              Yeni İş
            </AppText>
          </Pressable>
          )}
        </View>
      ) : view.jobs.length === 0 ? (
        <View className="items-center rounded-[14px] border border-line-softer bg-white py-10">
          <AppText variant="body" className="font-sans-medium text-[15px] text-text-muted">
            {CUSTOMER_JOBS_NO_MATCH}
          </AppText>
        </View>
      ) : (
        <OrderTable orders={view.jobs} onPressOrder={onPressOrder} onArchiveOrder={onArchiveOrder} onDeleteOrder={onDeleteOrder} />
      )}
    </View>
  );
}
