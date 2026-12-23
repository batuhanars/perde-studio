/**
 * Müşteri ekranının tek sanal listesinin öğeleri (Arama Hızı H2-a). Saf:
 * arama sonucundan ve sütun sayısından düz öğe dizisi kurar; boşluklar
 * (`gapBefore`) eski iç içe yerleşimin birebir karşılığıdır (bölüm arası 24,
 * başlık-içerik ve kart satırları arası 12).
 */

import type { ArchiveSearchResult, OrderResult } from '@shared/domain/archiveSearch';
import type { Customer } from '@shared/domain/customer';
import type { CustomerGroup, CustomerGroupKey } from '@shared/domain/customerStatus';

/**
 * Kart genişliği matematiğindeki kart aralığı. Eski `CARD_GAP`in aynısı;
 * `gap-3` className'iyle senkron tutulur (satır aralığı className'den gelir).
 */
export const CARD_GAP = 12;

/**
 * Öğenin üstündeki boşluk, eski iç içe yerleşimin karşılığı: `item` = `gap-3`
 * (başlık-içerik, kart satırları), `section` = `gap-6` (bölümler arası).
 * Sınıf adı olarak ekranda `pt-3` / `pt-6`ya çevrilir (rem tabanlı, piksel değil).
 */
export type ItemGap = 'none' | 'item' | 'section';

export type CustomersListItem =
  | { kind: 'title'; key: string; text: string; gapBefore: ItemGap }
  | { kind: 'group'; key: string; group: CustomerGroupKey; text: string; open: boolean; gapBefore: ItemGap }
  | { kind: 'cards'; key: string; customers: Customer[]; gapBefore: ItemGap }
  | { kind: 'tableHeader'; key: string; gapBefore: ItemGap; hasRows: boolean }
  | { kind: 'orderRow'; key: string; result: OrderResult; last: boolean }
  | { kind: 'empty'; key: string };

function chunk<T>(items: readonly T[], size: number): T[][] {
  const rows: T[][] = [];
  for (let i = 0; i < items.length; i += size) rows.push(items.slice(i, i + size));
  return rows;
}

/** Verilirse müşteri kartları durum gruplarına bölünür (Müşteri Gruplama); kapalı grubun kartı öğe üretmez. */
export interface CustomerGrouping {
  groups: readonly CustomerGroup<Customer>[];
  collapsed: readonly CustomerGroupKey[];
}

export function buildCustomersListItems(
  result: ArchiveSearchResult,
  columns: number,
  grouping?: CustomerGrouping
): CustomersListItem[] {
  const items: CustomersListItem[] = [];
  function pushCards(customers: readonly Customer[]) {
    for (const row of chunk(customers, columns)) {
      items.push({ kind: 'cards', key: `cards-${row[0].id}`, customers: row, gapBefore: 'item' });
    }
  }

  if (result.showCustomers) {
    items.push({ kind: 'title', key: 'customers-title', text: `Müşteriler · ${result.customers.length}`, gapBefore: 'none' });
    if (grouping === undefined) pushCards(result.customers);
    else {
      for (const { key, label, customers } of grouping.groups) {
        const open = !grouping.collapsed.includes(key);
        items.push({ kind: 'group', key: `group-${key}`, group: key, text: `${label} · ${customers.length}`, open, gapBefore: 'item' });
        if (open) pushCards(customers);
      }
    }
  }

  if (result.showOrders && !result.isEmpty) {
    items.push({
      kind: 'title',
      key: 'orders-title',
      text: `İşler · ${result.orders.length}`,
      gapBefore: items.length > 0 ? 'section' : 'none',
    });
    items.push({ kind: 'tableHeader', key: 'orders-header', gapBefore: 'item', hasRows: result.orders.length > 0 });
    result.orders.forEach((entry, index) => {
      items.push({ kind: 'orderRow', key: `order-${entry.order.id}`, result: entry, last: index === result.orders.length - 1 });
    });
  }

  if (result.isEmpty) items.push({ kind: 'empty', key: 'empty' });
  return items;
}
