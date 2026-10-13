import { useRouter } from 'expo-router';
import { useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react';
import { FlatList, InteractionManager, type LayoutChangeEvent, type ListRenderItem, View } from 'react-native';

import type { ArchiveView, DateRange } from '../../domain/archiveSearch';
import { buildFabricLabelMap, searchArchive, warmArchiveSearch } from '../../domain/archiveSearch';
import { activeCustomers, emptyCustomersMessage, isArchived } from '../../domain/customer';
import { activeOrders, orderStatsByCustomer } from '../../domain/order';
import { useCatalogStore } from '../../store/catalogStore';
import { useCustomerStore } from '../../store/customerStore';
import { useMeasurementStore } from '../../store/measurementStore';
import { unarchiveCustomer, unarchiveOrder } from '../../store/restoreFromArchive';
import { AppText } from '../../components/ui/AppText';
import { CustomerCardRow } from './components/CustomerCardRow';
import { computeCardColumns, computeCardWidth, MIN_CARD_WIDTH } from './components/customerGridLayout';
import { CustomerSearchBar } from './components/CustomerSearchBar';
import { BackupReminderBar } from './components/BackupReminderBar';
import { CustomersTopBar } from './components/CustomersTopBar';
import { EmptyCustomersState } from './components/EmptyCustomersState';
import { NewCustomerBox } from './components/NewCustomerBox';
import { OrderResultRow } from './components/OrderResultRow';
import { OrderResultsTableHeader } from './components/OrderResultsTableHeader';
import { computeResultColumnWidths } from './components/orderTableLayout';
import { buildCustomersListItems, CARD_GAP, type CustomersListItem, type ItemGap } from './customersListItems';

/** Arama dizinini ısıtma: her parçada kaç sipariş, parçalar arası bekleme (ms). */
const WARM_CHUNK = 150;
const WARM_PAUSE_MS = 16;

/** FlatList çizim penceresi (H3-b, ölçülerek). */
const LIST_INITIAL_ROWS = 10;
const LIST_BATCH_ROWS = 8;
const LIST_WINDOW_SIZE = 5;

/** `ItemGap` → üst boşluk sınıfı (eski `gap-3` / `gap-6`). */
const GAP_CLASS: Record<ItemGap, string> = { none: '', item: 'pt-3', section: 'pt-6' };

/**
 * Müşteri listesi ekranı (Sipariş Akışı Tur 1a/1b, contract §7a, §7a-3, §3).
 * Sadece compose eder — domain state `customerStore`da, geçici UI durumu
 * (arama metni, filtre, kutu açık/kapalı) burada.
 *
 * **Rail artık burada DEĞİL** (Tur 1b) — `app/(shell)/_layout.tsx`'in
 * `AppShell`i tarafından besleniyor, bkz. o dosyanın JSDoc'u. Bu ekran
 * yalnız rail'in SAĞINDAKİ değişen içeriği render ediyor.
 *
 * **Boş durum** (contract §7a): rail ve üst şerit her zaman render edilir
 * (`CustomersTopBar` koşulsuz), yalnız arama/filtre/ızgara alanı
 * `EmptyCustomersState`e dönüşüyor.
 *
 * **Navigasyon Tur 1b'de bağlandı** (contract §3: "Müşteri kartına dokunma
 * detayı açar; 'Yeni Müşteri' kaydedince doğrudan detaya gider"). İkisi de
 * aynı `goToCustomer`i kullanıyor — `NewCustomerBox`un `onSaved` prop'u
 * `CustomerGrid`in `onPressCustomer`iyle aynı imzayı (`(id: string) => void`)
 * paylaşıyor, ikinci bir yönlendirme fonksiyonu yazılmadı.
 */
function keyOfItem(item: CustomersListItem): string {
  return item.key;
}

export function CustomersScreen() {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState('');
  // H1-d: kutu her tuşta hemen güncellenir, sonuç ertelenmiş sorguyla gecikmeli gelir.
  const deferredQuery = useDeferredValue(searchQuery);
  const [filter, setFilter] = useState<ArchiveView>('all');
  const [dateRange, setDateRange] = useState<DateRange | null>(null);
  const [newCustomerOpen, setNewCustomerOpen] = useState(false);

  // Arşivliler store'da durur; arama/süzme `searchArchive`te (saf, testli),
  // burada yalnız bir kez `useMemo` ile çağrılır (Arşiv Arama A-g).
  const allCustomers = useCustomerStore((state) => state.customers);
  const allOrders = useMeasurementStore((state) => state.orders);
  const fabrics = useCatalogStore((state) => state.fabrics);
  const fabricLabels = useMemo(() => buildFabricLabelMap(fabrics), [fabrics]);

  // H3-c: ilk frame çizildikten ve etkileşimler bittikten sonra arama dizini küçük parçalarla
  // ısıtılır; ilk tuş kurulum bedeli ödemez, açılış uzamaz. Veri değişirse yeniden başlar
  // (kurulmuş girdiler önbellekten gelir).
  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const input = { customers: allCustomers, orders: allOrders, fabricLabels };
    function step(from: number) {
      if (cancelled) return;
      const next = warmArchiveSearch(input, from, WARM_CHUNK);
      if (next < allOrders.length) timer = setTimeout(() => step(next), WARM_PAUSE_MS);
    }
    const task = InteractionManager.runAfterInteractions(() => step(0));
    return () => {
      cancelled = true;
      task.cancel();
      if (timer !== undefined) clearTimeout(timer);
    };
  }, [allCustomers, allOrders, fabricLabels]);

  const customers = activeCustomers(allCustomers);
  // K4: kayıt hiç yok ↔ hepsi arşivli iki ayrı metin.
  const emptyMessage = emptyCustomersMessage(allCustomers.length, customers.length);
  const hasArchived = allCustomers.some(isArchived) || allOrders.some(isArchived);
  // Arşivde hiçbir şey kalmadıysa "Arşivdekiler" seçili kalmaz.
  const effectiveFilter: ArchiveView = filter === 'archived' && !hasArchived ? 'all' : filter;
  const archiveView = effectiveFilter === 'archived';

  const result = useMemo(
    () =>
      searchArchive({
        customers: allCustomers,
        orders: allOrders,
        fabricLabels,
        query: deferredQuery,
        range: dateRange,
        view: effectiveFilter,
      }),
    [allCustomers, allOrders, fabricLabels, deferredQuery, dateRange, effectiveFilter]
  );
  // Kart sayacı: arşiv görünümünde müşterinin tüm siparişleri, aksi halde aktif olanlar.
  const cardOrders = useMemo(() => (archiveView ? allOrders : activeOrders(allOrders)), [archiveView, allOrders]);

  // H2-d: müşteri başına sayaçlar tek geçişte; kart başına filtre yok.
  const stats = useMemo(() => orderStatsByCustomer(cardOrders), [cardOrders]);

  // H2-c: liste genişliği bir kez ölçülür; kart genişliği, sütun sayısı ve tablo sütunları ondan türer.
  const [listWidth, setListWidth] = useState(0);
  const contentWidth = listWidth;
  const cardWidth = computeCardWidth(contentWidth, MIN_CARD_WIDTH, CARD_GAP);
  const columns = computeCardColumns(contentWidth, MIN_CARD_WIDTH, CARD_GAP);
  const resultWidths = computeResultColumnWidths(contentWidth, archiveView);
  // İlk frame'de genişlik 0 iken hiçbir öğe çizilmez (tek sütun "sıçraması" olmaz).
  const listItems = useMemo(
    () => (contentWidth > 0 ? buildCustomersListItems(result, columns) : []),
    [result, columns, contentWidth]
  );

  const noFilters = deferredQuery.trim() === '' && dateRange === null;
  // Boş sonuç metni (A2b): arama/tarih varsa tek metin; arşiv/aktif müşteri yok metinleri yerinde.
  const resultEmptyMessage =
    archiveView && noFilters
      ? 'Arşivde kayıt yok.'
      : emptyMessage !== null && noFilters
        ? emptyMessage
        : 'Bu aramayla eşleşen kayıt yok.';

  function openNewCustomer() {
    setNewCustomerOpen(true);
  }

  const goToCustomer = useCallback((id: string) => router.push(`/customers/${id}`), [router]);
  const goToOrder = useCallback((orderId: string) => router.push(`/orders/${orderId}/measurement`), [router]);
  const restoreCustomer = archiveView ? unarchiveCustomer : undefined;
  const restoreOrder = archiveView ? unarchiveOrder : undefined;

  function handleListLayout(event: LayoutChangeEvent) {
    setListWidth(event.nativeEvent.layout.width);
  }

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
      case 'cards':
        return (
          <View className={GAP_CLASS[item.gapBefore]}>
            <CustomerCardRow
              customers={item.customers}
              cardWidth={cardWidth}
              stats={stats}
              onPressCustomer={goToCustomer}
              onRestoreCustomer={restoreCustomer}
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
            onPressOrder={goToOrder}
            onRestoreOrder={restoreOrder}
          />
        );
      case 'empty':
        return (
          <AppText variant="body" className="font-sans-medium text-[15px] text-text-muted">
            {resultEmptyMessage}
          </AppText>
        );
    }
  };

  return (
    <View className="flex-1">
      <CustomersTopBar onAddCustomer={openNewCustomer} />
      <BackupReminderBar />

      {emptyMessage !== null && !hasArchived ? (
        <EmptyCustomersState message={emptyMessage} onAddCustomer={openNewCustomer} />
      ) : (
        <>
          <CustomerSearchBar
            query={searchQuery}
            onQueryChange={setSearchQuery}
            filter={effectiveFilter}
            onFilterChange={setFilter}
            dateRange={dateRange}
            onDateRangeChange={setDateRange}
          />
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
        </>
      )}

      <NewCustomerBox visible={newCustomerOpen} onClose={() => setNewCustomerOpen(false)} onSaved={goToCustomer} />
    </View>
  );
}
