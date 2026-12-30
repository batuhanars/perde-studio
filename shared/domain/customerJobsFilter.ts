/**
 * Müşteri detayında iş arama ve durum süzmesi (Müşteri İşleri Filtre contract). Tablet ve panel aynı fonksiyonu
 * kullanır. Eşleşme `matchOrderLevel` (Müşteriler aramasının iş düzeyi: iş no, oda, ürün tipi, kumaş), durum
 * `matchesOrderStatus` (durum çiplerinin kuralı); burada ikinci bir kural yazılmaz. Müşteri adı/telefonu aranmaz.
 */

import { matchOrderLevel, type FabricLabelMap } from './archiveSearch';
import { matchesOrderStatus, type CustomerStatusFilter } from './customerStatus';
import type { Order } from './order';

/** Arama kutusu ve çipler listelenen iş sayısı bunu AŞINCA görünür (6+). */
export const CUSTOMER_JOBS_FILTER_THRESHOLD = 5;

export interface CustomerJobsFilter {
  query: string;
  status: CustomerStatusFilter;
}

export const EMPTY_CUSTOMER_JOBS_FILTER: CustomerJobsFilter = { query: '', status: 'all' };

/** Süzme yokken boş sonuç metni yerine yeni iş boş durumu gösterilir; bu metin yalnız süzme sonucu boşken. */
export const CUSTOMER_JOBS_NO_MATCH = 'Bu aramayla eşleşen iş yok.';
export const CUSTOMER_JOBS_SEARCH_PLACEHOLDER = 'İş no, oda veya kumaş ara';

export interface CustomerJobsView<T> {
  /** Arama çubuğu çizilsin mi: SÜZMEDEN ÖNCEKİ sayıya bakar. */
  showFilter: boolean;
  /** Listelenecek işler; verilen sırayla. */
  jobs: T[];
  /** Süzme etkin mi (başlık "2 / 8" olur). */
  filtering: boolean;
}

/** Çubuk yoksa süzme UYGULANMAZ: görünmeyen bir arama listeden iş saklayamaz. */
export function customerJobsView<T extends Pick<Order, 'number' | 'rooms' | 'lockedAt' | 'completedAt' | 'cancelledAt' | 'onHoldAt'>>(
  orders: readonly T[],
  filter: CustomerJobsFilter,
  fabricLabels: FabricLabelMap
): CustomerJobsView<T> {
  const showFilter = orders.length > CUSTOMER_JOBS_FILTER_THRESHOLD;
  const query = filter.query.trim();
  const filtering = showFilter && (query !== '' || filter.status !== 'all');
  if (!filtering) return { showFilter, jobs: [...orders], filtering };
  const jobs = orders.filter(
    (order) => matchesOrderStatus(order, filter.status) && (query === '' || matchOrderLevel(order, query, fabricLabels).matched)
  );
  return { showFilter, jobs, filtering };
}

/** "8" ya da süzülürken "2 / 8". */
export function customerJobsCount(view: Pick<CustomerJobsView<unknown>, 'jobs' | 'filtering'>, total: number): string {
  return view.filtering ? `${view.jobs.length} / ${total}` : String(total);
}
