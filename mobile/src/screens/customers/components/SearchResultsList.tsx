import { useCallback, useMemo, useState } from 'react';
import { FlatList, type LayoutChangeEvent, type ListRenderItem, View } from 'react-native';

import { BrandWatermark } from '../../../components/shared/BrandWatermark';
import { AppText } from '../../../components/ui/AppText';
import type { ArchiveSearchResult } from '@shared/domain/archiveSearch';
import type { Order } from '@shared/domain/order';
import { customerStatusSummaries, groupCustomers } from '@shared/domain/customerStatus';
import { useCustomerGroupStore } from '../../../store/customerGroupStore';
import type { ArchiveRecordActions } from '../../archive/ArchiveMenuButton';
import { buildCustomersListItems, CARD_GAP, type CustomersListItem, type ItemGap } from '../customersListItems';
import { CustomerCardRow } from './CustomerCardRow';
import { CustomerGroupHeader } from './CustomerGroupHeader';
import { computeCardColumns, computeCardWidth, MIN_CARD_WIDTH } from './customerGridLayout';
import { OrderResultRow } from './OrderResultRow';
import { OrderResultsTableHeader } from './OrderResultsTableHeader';
import { computeResultColumnWidths } from './orderTableLayout';

/** FlatList çizim penceresi (H3-b, ölçülerek). */
const LIST_INITIAL_ROWS = 10;
const LIST_BATCH_ROWS = 8;
const LIST_WINDOW_SIZE = 5;

/** `ItemGap` → üst boşluk sınıfı (eski `gap-3` / `gap-6`). */
const GAP_CLASS: Record<ItemGap, string> = { none: '', item: 'pt-3', section: 'pt-6' };

function keyOfItem(item: CustomersListItem): string {
  return item.key;
}

interface SearchResultsListProps {
  result: ArchiveSearchResult;
  /** Kart sayaçlarının sayıldığı siparişler: Müşteriler'de aktifler, Arşiv'de hepsi. */
  statsOrders: readonly Order[];
  /** İki bölüm de boşken yazılan metin. */
  emptyMessage: string;
  onPressCustomer: (id: string) => void;
  onPressOrder: (orderId: string) => void;
  /** Müşteri kartları durum gruplarında (Müşteri Gruplama): Müşteriler ve Arşiv ekranında, süzgeçsizken. */
  grouped?: boolean;
  /** Yalnız Arşiv ekranında verilir: kart/satır açılmaz, ⋮ menüsü çıkar (Teslim D-c). Müşteri ve sipariş id'leri ayrı uzaylardır, eylemler ayrı. */
  archive?: { customers: ArchiveRecordActions; orders: ArchiveRecordActions };
}

/**
 * Müşteriler ve Arşiv ekranlarının ortak sonuç listesi (Arama Hızı H2/H3'ten
 * `CustomersScreen`den çıkarıldı, Teslim D-c): `Müşteriler · N` kartları ve
 * `Siparişler · N` tablosu tek sanal listede. Liste genişliği bir kez ölçülür
 * (H2-c); kart genişliği, sütun sayısı ve tablo sütunları ondan türer.
 */
export function SearchResultsList({
  result,
  statsOrders,
  emptyMessage,
  onPressCustomer,
  onPressOrder,
  grouped = false,
  archive,
}: SearchResultsListProps) {
  const archiveView = archive !== undefined;
  // H2-d: müşteri başına sayaçlar tek geçişte; kart başına filtre yok.
  const stats = useMemo(() => customerStatusSummaries(statsOrders), [statsOrders]);

  const [listWidth, setListWidth] = useState(0);
  const cardWidth = computeCardWidth(listWidth, MIN_CARD_WIDTH, CARD_GAP);
  const columns = computeCardColumns(listWidth, MIN_CARD_WIDTH, CARD_GAP);
  const resultWidths = computeResultColumnWidths(listWidth, archiveView);
  const groups = useMemo(() => (grouped ? groupCustomers(result.customers, stats, archiveView) : null), [grouped, result.customers, stats, archiveView]);
  const collapsed = useCustomerGroupStore((state) => state.collapsed);
  const toggleGroup = useCustomerGroupStore((state) => state.toggle);
  // İlk frame'de genişlik 0 iken hiçbir öğe çizilmez (tek sütun "sıçraması" olmaz).
  const listItems = useMemo(
    () => (listWidth > 0 ? buildCustomersListItems(result, columns, groups === null ? undefined : { groups, collapsed }) : []),
    [result, columns, listWidth, groups, collapsed]
  );

  const handleListLayout = useCallback((event: LayoutChangeEvent) => {
    setListWidth(event.nativeEvent.layout.width);
  }, []);

  const renderItem: ListRenderItem<CustomersListItem> = ({ item }) => {
    switch (item.kind) {
      case 'title':
        return (
          <View className={GAP_CLASS[item.gapBefore]}>
            <AppText variant="label" className="font-sans-bold">
              {item.text}
            </AppText>
          </View>
        );
      case 'group':
        return (
          <View className={GAP_CLASS[item.gapBefore]}>
            <CustomerGroupHeader text={item.text} open={item.open} onPress={() => toggleGroup(item.group)} />
          </View>
        );
      case 'cards':
        return (
          <View className={GAP_CLASS[item.gapBefore]}>
            <CustomerCardRow
              customers={item.customers}
              cardWidth={cardWidth}
              stats={stats}
              onPressCustomer={onPressCustomer}
              archiveActions={archive?.customers}
            />
          </View>
        );
      case 'tableHeader':
        return (
          <View className={GAP_CLASS[item.gapBefore]}>
            <OrderResultsTableHeader
              customerWidth={resultWidths.customer}
              matchWidth={resultWidths.match}
              archiveView={archiveView}
              hasRows={item.hasRows}
            />
          </View>
        );
      case 'orderRow':
        return (
          <OrderResultRow
            entry={item.result}
            customerWidth={resultWidths.customer}
            matchWidth={resultWidths.match}
            last={item.last}
            onPressOrder={onPressOrder}
            archiveActions={archive?.orders}
          />
        );
      case 'empty':
        return (
          <AppText variant="body" className="font-sans-medium text-[15px] text-text-muted">
            {emptyMessage}
          </AppText>
        );
    }
  };

  // Hiç sonuç yokken liste yerine filigranlı boş durum (Rozet R2).
  if (result.isEmpty) {
    return (
      <BrandWatermark>
        <AppText variant="body" className="font-sans-medium text-[15px] text-text-muted">
          {emptyMessage}
        </AppText>
      </BrandWatermark>
    );
  }

  return (
    <View className="flex-1 px-6">
      <FlatList
        data={listItems}
        keyExtractor={keyOfItem}
        renderItem={renderItem}
        onLayout={handleListLayout}
        contentContainerClassName="pb-6 pt-1.5"
        keyboardShouldPersistTaps="handled"
        initialNumToRender={LIST_INITIAL_ROWS}
        maxToRenderPerBatch={LIST_BATCH_ROWS}
        windowSize={LIST_WINDOW_SIZE}
      />
    </View>
  );
}
