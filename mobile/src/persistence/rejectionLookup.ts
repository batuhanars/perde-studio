import type { RejectionLookup } from '../screens/sync/syncTexts';
import type { Db } from '@shared/persistence/db';
import type { TableName } from '@shared/persistence/rows';
import { ORDER_SCOPED_TABLES } from './syncState';

/**
 * Reddedilen satırın ne olduğunu yerel veriden okur (Senkron K4c, contract §4.1): sipariş numarası, müşteri adı,
 * katalog kaydı adı. Yalnız okur. Silinmiş (satırı artık olmayan) ya da bulunamayan kayıt için alanlar `null`
 * kalır; metin tarafı "Bir kayıt" der. Tombstone satırı (deleted = 1) da okunur: ad hâlâ oradadır.
 */
const NO_LOOKUP: RejectionLookup = { orderNumber: null, customerName: null, recordName: null };

const CLAUSE_PREVIEW = 40;

function one<T>(db: Db, sql: string, params: string[]): T | null {
  return db.all<T>(sql, params)[0] ?? null;
}

function customerName(db: Db, customerId: string): string | null {
  return one<{ name: string }>(db, 'SELECT name FROM customers WHERE id = ?', [customerId])?.name ?? null;
}

function fabricName(db: Db, id: string): string | null {
  const row = one<{ brand: string; model: string; color: string | null }>(db, 'SELECT brand, model, color FROM fabrics WHERE id = ?', [id]);
  if (row === null) return null;
  return [row.brand, row.model, row.color].filter((part): part is string => part !== null && part !== '').join(' ') || null;
}

function catalogName(db: Db, table: TableName, id: string): string | null {
  switch (table) {
    case 'brands':
      return one<{ name: string }>(db, 'SELECT name FROM brands WHERE id = ?', [id])?.name ?? null;
    case 'fabrics':
    case 'fabric_prices':
      return fabricName(db, id);
    case 'pleat_types':
      return one<{ name: string }>(db, 'SELECT name FROM pleat_types WHERE id = ?', [id])?.name ?? null;
    case 'product_variants':
    case 'variant_prices':
      return one<{ name: string }>(db, 'SELECT name FROM product_variants WHERE id = ?', [id])?.name ?? null;
    case 'contract_clauses': {
      const text = one<{ text: string }>(db, 'SELECT text FROM contract_clauses WHERE id = ?', [id])?.text ?? null;
      if (text === null) return null;
      return text.length > CLAUSE_PREVIEW ? `${text.slice(0, CLAUSE_PREVIEW)}…` : text;
    }
    default:
      return null;
  }
}

export function readRejectionLookup(db: Db, table: TableName, id: string): RejectionLookup {
  if (table === 'customers') {
    const name = customerName(db, id);
    return { orderNumber: null, customerName: name, recordName: name };
  }
  let orderId: string | null = null;
  if (table === 'orders') orderId = id;
  else if (ORDER_SCOPED_TABLES.includes(table)) {
    orderId = one<{ order_id: string }>(db, `SELECT order_id FROM ${table} WHERE id = ?`, [id])?.order_id ?? null;
  }
  if (orderId !== null) {
    const order = one<{ number: number; customer_id: string }>(db, 'SELECT number, customer_id FROM orders WHERE id = ?', [orderId]);
    if (order === null) return NO_LOOKUP;
    return { orderNumber: order.number, customerName: customerName(db, order.customer_id), recordName: null };
  }
  return { orderNumber: null, customerName: null, recordName: catalogName(db, table, id) };
}
