import { useEffect, useMemo } from 'react';
import { InteractionManager } from 'react-native';

import type { ArchiveView, DateRange } from '@shared/domain/archiveSearch';
import type { CustomerStatusFilter } from '@shared/domain/customerStatus';
import { buildFabricLabelMap, searchArchive, warmArchiveSearch } from '@shared/domain/archiveSearch';
import { useCatalogStore } from '../../store/catalogStore';
import { useCustomerStore } from '../../store/customerStore';
import { useMeasurementStore } from '../../store/measurementStore';

/** Arama dizinini ısıtma: her parçada kaç sipariş, parçalar arası bekleme (ms). */
const WARM_CHUNK = 150;
const WARM_PAUSE_MS = 16;

/**
 * Müşteriler ve Arşiv ekranlarının ortak arama kancası (Teslim D-c; eskiden
 * `CustomersScreen`in gövdesindeydi). Store'lardan okur, arama dizinini
 * ısıtır (Arama Hızı H3-c) ve `searchArchive`i bir kez `useMemo`da çağırır
 * (Arşiv Arama A-g). `query` çağıranın ertelenmiş (`useDeferredValue`) sorgusudur.
 */
export function useArchiveSearch(view: ArchiveView, query: string, range: DateRange | null, status: CustomerStatusFilter = 'all') {
  const customers = useCustomerStore((state) => state.customers);
  const orders = useMeasurementStore((state) => state.orders);
  const fabrics = useCatalogStore((state) => state.fabrics);
  const fabricLabels = useMemo(() => buildFabricLabelMap(fabrics), [fabrics]);

  // H3-c: ilk frame çizildikten ve etkileşimler bittikten sonra arama dizini küçük parçalarla
  // ısıtılır; ilk tuş kurulum bedeli ödemez, açılış uzamaz. Veri değişirse yeniden başlar
  // (kurulmuş girdiler önbellekten gelir).
  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const input = { customers, orders, fabricLabels };
    function step(from: number) {
      if (cancelled) return;
      const next = warmArchiveSearch(input, from, WARM_CHUNK);
      if (next < orders.length) timer = setTimeout(() => step(next), WARM_PAUSE_MS);
    }
    const task = InteractionManager.runAfterInteractions(() => step(0));
    return () => {
      cancelled = true;
      task.cancel();
      if (timer !== undefined) clearTimeout(timer);
    };
  }, [customers, orders, fabricLabels]);

  const result = useMemo(
    () => searchArchive({ customers, orders, fabricLabels, query, range, view, status }),
    [customers, orders, fabricLabels, query, range, view, status]
  );

  return { customers, orders, result };
}
