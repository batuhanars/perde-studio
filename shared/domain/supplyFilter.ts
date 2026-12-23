/** Ürün Takibi süzgeçleri (URUN_TAKIBI_CONTRACT §3): durum, marka grubu, arama, teslimi yaklaşan/geçen. Saf. */
import { foldTurkish } from './customer';
import { formatOrderNumber } from './order';
import type { PendingSupplyStatus, SupplyTracking, SupplyTrackingGroup, SupplyTrackingRow } from './supplyTracking';

export interface SupplyFilter {
  /** `null` = Bekleyen (hepsi). */
  status: PendingSupplyStatus | null;
  /** Grup anahtarı; `null` = bütün markalar. */
  group: string | null;
  query: string;
  urgentOnly: boolean;
}

export interface FilteredSupply {
  groups: SupplyTrackingGroup[];
  shown: number;
  /** Durum çipleri: durum süzgeci HARİÇ diğer süzgeçlerden geçen satırlar. */
  counts: Record<PendingSupplyStatus, number>;
  countAll: number;
}

const matchesQuery = (row: SupplyTrackingRow, query: string): boolean =>
  [row.customerName, formatOrderNumber(row.orderNumber), row.model, row.color].some(
    (value) => value !== null && foldTurkish(value).includes(query),
  );

export function filterSupply(tracking: SupplyTracking, filter: SupplyFilter): FilteredSupply {
  const query = foldTurkish(filter.query.trim());
  const counts: Record<PendingSupplyStatus, number> = { not_ordered: 0, ordered: 0, in_production: 0 };
  let countAll = 0;
  let shown = 0;
  const groups: SupplyTrackingGroup[] = [];
  for (const group of tracking.groups) {
    if (filter.group !== null && group.key !== filter.group) continue;
    const rows: SupplyTrackingRow[] = [];
    for (const row of group.rows) {
      if (filter.urgentOnly && row.delivery === null) continue;
      if (query !== '' && !matchesQuery(row, query)) continue;
      counts[row.status] += 1;
      countAll += 1;
      if (filter.status === null || row.status === filter.status) rows.push(row);
    }
    shown += rows.length;
    if (rows.length > 0) groups.push({ ...group, rows });
  }
  return { groups, shown, counts, countAll };
}
