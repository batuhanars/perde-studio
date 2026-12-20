import { customerToRow, flattenOrder, orderToRow, type TableRowEntry } from '../persistence/rows';
import { tombstoneEntryOf } from '../persistence/tombstone';
import type { Customer } from '../domain/customer';
import type { Order } from '../domain/order';
import type { RecordPlan } from '../domain/recordActions';
import type { LocalRowEntry } from './pushPayload';

/**
 * Kayıt işlemlerinin (arşivle / çıkar / sil) push satırları (Web D9). Müşteri işlemleri iki GRUP üretir: önce sipariş
 * satırları, hepsi kabul edildiyse müşteri satırı (sunucu müşteri satırında tutuş denetlemez, siparişte eder; kısmi
 * sonuçta müşteri siparişlerinden önce gitmesin). Saf: ağa dokunmaz.
 */
export interface RecordRowGroups {
  orderRows: LocalRowEntry[];
  customerRows: LocalRowEntry[];
}

/** Arşiv planı → yalnız `archived_at` değişen satırlar (kısmi UPDATE). */
export function planRowGroups(plan: RecordPlan): RecordRowGroups {
  return {
    orderRows: plan.orders.map(({ before, after }) => ({
      table: 'orders',
      id: after.id,
      row: orderToRow(after),
      before: orderToRow(before),
    })),
    customerRows: plan.customers.map(({ before, after }) => ({
      table: 'customers',
      id: after.id,
      row: customerToRow(after),
      before: customerToRow(before),
    })),
  };
}

/** Siparişin bütün satırları tombstone (imzalı sözleşme dahil; kişisel sütunlar boş). */
export function orderDeleteRows(order: Order): LocalRowEntry[] {
  const rows: TableRowEntry[] = [];
  flattenOrder(order, rows);
  return rows.map(tombstoneEntryOf);
}

/** Müşteri silme: siparişlerin satırları ve müşteri tombstone'u AYRI gruplar. */
export function customerDeleteRows(customer: Customer, orders: readonly Order[]): RecordRowGroups {
  return {
    orderRows: orders.filter((order) => order.customerId === customer.id).flatMap(orderDeleteRows),
    customerRows: [tombstoneEntryOf({ table: 'customers', id: customer.id, row: customerToRow(customer) })],
  };
}
