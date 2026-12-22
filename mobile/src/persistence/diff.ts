import type { Brand } from '@shared/domain/brand';
import type { Fabric, PleatType, ProductVariant, ShopSettings } from '@shared/domain/catalog';
import { SHOP_SETTINGS_ID } from '@shared/domain/catalog';
import type { ContractClause } from '@shared/domain/contractClause';
import type { Customer } from '@shared/domain/customer';
import type { Order } from '@shared/domain/order';
import type { Room } from '@shared/domain/types';
import {
  brandToRow,
  contractClauseToRow,
  customerToRow,
  fabricPriceToRow,
  fabricToRow,
  flattenOrder,
  flattenRoom,
  pleatTypeToRow,
  productVariantToRow,
  settingsToRow,
  TABLES_PARENT_FIRST,
  variantPriceToRow,
  type TableName,
  type TableRowEntry,
  type TableRowMap,
} from '@shared/persistence/rows';

export type { TableName };

export type RowOp =
  | { [T in TableName]: { kind: 'upsert'; table: T; row: TableRowMap[T] } }[TableName]
  | { kind: 'tombstone'; table: TableName; id: string };

/** Upsert'lerin tablo sırası: ebeveyn önce (FK); her fiyat tablosu ana tablosundan hemen sonra (`rows.ts`). */
const TABLE_ORDER: readonly TableName[] = TABLES_PARENT_FIRST;

function rowsEqual(a: object, b: object): boolean {
  const left = a as Record<string, unknown>;
  const right = b as Record<string, unknown>;
  const keys = Object.keys(left);
  if (keys.length !== Object.keys(right).length) return false;
  return keys.every((key) => left[key] === right[key]);
}

function keyOf(entry: Pick<TableRowEntry, 'table' | 'id'>): string {
  return `${entry.table}:${entry.id}`;
}

/**
 * Önceki ve sonraki satır kümelerinden işlemleri çıkarır: yeni ya da
 * değişmiş satır -> upsert (tablo sırasıyla, ebeveyn önce); öncekinde olup
 * sonrakinde olmayan -> tombstone. Kimlik GLOBAL eşleşir (tablo + id): başka
 * odaya taşınan bir pencere tombstone değil upsert olur.
 */
function diffEntries(prev: readonly TableRowEntry[], next: readonly TableRowEntry[]): RowOp[] {
  const prevByKey = new Map<string, TableRowEntry>();
  for (const entry of prev) prevByKey.set(keyOf(entry), entry);
  const nextKeys = new Set<string>();

  const upserts: RowOp[] = [];
  for (const entry of next) {
    const key = keyOf(entry);
    nextKeys.add(key);
    const before = prevByKey.get(key);
    if (before === undefined || !rowsEqual(before.row, entry.row)) {
      upserts.push({ kind: 'upsert', table: entry.table, row: entry.row } as RowOp);
    }
  }
  // Dizi sıralaması kararlı (Node >= 11): tablo içi göreli sıra korunur.
  upserts.sort((a, b) => TABLE_ORDER.indexOf(a.table) - TABLE_ORDER.indexOf(b.table));

  const tombstones: RowOp[] = [];
  for (const entry of prev) {
    if (!nextKeys.has(keyOf(entry))) tombstones.push({ kind: 'tombstone', table: entry.table, id: entry.id });
  }
  return [...upserts, ...tombstones];
}

/**
 * Müşteri farkı. Store'dan çıkan müşteri tombstone olur (Teslim D-f kalıcı silme:
 * `deleteCustomer`); arşivleme satırı silmez, yalnız `archived_at` yazar.
 */
export function diffCustomers(prev: readonly Customer[], next: readonly Customer[]): RowOp[] {
  if (prev === next) return [];
  const toEntries = (customers: readonly Customer[]): TableRowEntry[] =>
    customers.map((customer) => ({ table: 'customers', id: customer.id, row: customerToRow(customer) }));
  return diffEntries(toEntries(prev), toEntries(next));
}

/**
 * Katalog farkı (Fiyat contract §4c): kumaşlar, pile türleri ve tek satırlık
 * ayar. Silme yok (arşiv; kumaş, pile ve madde silinmez), yani tombstone üretilmez; ayar satırı her iki
 * tarafta da vardır. Persister bunu sipariş farkından ÖNCE yazar: katmanın
 * `fabric_id`si henüz yazılmamış bir kumaşa FK ile bağlanmasın.
 */
interface CatalogState {
  brands: readonly Brand[];
  fabrics: readonly Fabric[];
  pleatTypes: readonly PleatType[];
  productVariants: readonly ProductVariant[];
  contractClauses: readonly ContractClause[];
  settings: ShopSettings;
}

export function diffCatalog(
  prev: CatalogState,
  next: CatalogState
): RowOp[] {
  const toEntries = (catalog: typeof prev): TableRowEntry[] => [
    ...catalog.brands.map((brand): TableRowEntry => ({ table: 'brands', id: brand.id, row: brandToRow(brand) })),
    ...catalog.fabrics.flatMap((fabric): TableRowEntry[] => [
      { table: 'fabrics', id: fabric.id, row: fabricToRow(fabric) },
      { table: 'fabric_prices', id: fabric.id, row: fabricPriceToRow(fabric) },
    ]),
    ...catalog.pleatTypes.map(
      (pleat): TableRowEntry => ({ table: 'pleat_types', id: pleat.id, row: pleatTypeToRow(pleat) })
    ),
    ...catalog.productVariants.flatMap((variant): TableRowEntry[] => [
      { table: 'product_variants', id: variant.id, row: productVariantToRow(variant) },
      { table: 'variant_prices', id: variant.id, row: variantPriceToRow(variant) },
    ]),
    ...catalog.contractClauses.map(
      (clause): TableRowEntry => ({ table: 'contract_clauses', id: clause.id, row: contractClauseToRow(clause) })
    ),
    { table: 'shop_settings', id: SHOP_SETTINGS_ID, row: settingsToRow(catalog.settings) },
  ];
  if (prev.brands === next.brands && prev.fabrics === next.fabrics && prev.pleatTypes === next.pleatTypes &&
    prev.productVariants === next.productVariants &&
    prev.contractClauses === next.contractClauses &&
    prev.settings === next.settings) {
    return [];
  }
  return diffEntries(toEntries(prev), toEntries(next));
}

/**
 * Sipariş ağacı farkı (contract §4). Referans eşitliği yalnız HIZ içindir:
 * aynı referanslı sipariş ve oda alt ağacına inilmez; doğruluk satır
 * alanlarının karşılaştırılmasından gelir.
 *
 * Aynı referanslı oda iki tarafta da atlanır. Bu güvenli: o odanın
 * pencereleri iki tarafta da aynı odada, yani başka bir odadan o odaya
 * "taşınan" bir düğüm olamaz.
 */
export function diffOrders(prev: readonly Order[], next: readonly Order[]): RowOp[] {
  if (prev === next) return [];

  const prevById = new Map(prev.map((order) => [order.id, order]));
  const nextIds = new Set(next.map((order) => order.id));

  const prevEntries: TableRowEntry[] = [];
  const nextEntries: TableRowEntry[] = [];

  for (const order of next) {
    const before = prevById.get(order.id);
    if (before === order) continue;
    flattenChangedOrder(before, order, prevEntries, nextEntries);
  }
  // Silinen sipariş (Teslim D-f kalıcı silme dahil): kendisi ve bütün torunları (hiçbiri `next`te yok).
  for (const order of prev) {
    if (!nextIds.has(order.id)) flattenOrder(order, prevEntries);
  }

  return diffEntries(prevEntries, nextEntries);
}

function flattenChangedOrder(
  before: Order | undefined,
  order: Order,
  prevEntries: TableRowEntry[],
  nextEntries: TableRowEntry[],
): void {
  if (before === undefined) {
    flattenOrder(order, nextEntries);
    return;
  }

  const beforeRooms = new Map<string, Room>(before.rooms.map((room) => [room.id, room]));
  const unchangedRoomIds = new Set<string>();
  for (const room of order.rooms) {
    if (beforeRooms.get(room.id) === room) unchangedRoomIds.add(room.id);
  }

  // Sipariş satırının kendisi, sonra değişen odalar (alt ağaçlarıyla).
  flattenOrder({ ...before, rooms: [] }, prevEntries);
  flattenOrder({ ...order, rooms: [] }, nextEntries);
  for (const room of before.rooms) {
    if (!unchangedRoomIds.has(room.id)) flattenRoom(room, before.id, prevEntries);
  }
  for (const room of order.rooms) {
    if (!unchangedRoomIds.has(room.id)) flattenRoom(room, order.id, nextEntries);
  }
}
