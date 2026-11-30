import { defaultShopSettings, type Fabric, type PleatType, type ProductVariant, type ShopSettings } from '../domain/catalog';
import type { ContractClause } from '../domain/contractClause';
import type { Customer } from '../domain/customer';
import type { Order } from '../domain/order';
import type { Db } from './db';
import {
  rowToContractClause,
  rowToCustomer,
  rowToFabric,
  rowToItem,
  rowToLayer,
  rowToOrder,
  rowToAddon,
  rowToOrderContract,
  rowToPayment,
  rowToPleatType,
  rowToProductVariant,
  rowToRoom,
  rowToSegment,
  rowToSettings,
  rowToWindow,
  TABLE_COLUMNS,
  type TableName,
  type TableRowMap,
} from './rows';

export interface PersistedState {
  customers: Customer[];
  orders: Order[]; // arşivliler dahil
  /** Katalog (Fiyat contract §4c); arşivliler dahil. */
  fabrics: Fabric[];
  pleatTypes: PleatType[];
  /** Perde türleri (Revize V2); arşivliler dahil. */
  productVariants: ProductVariant[];
  /** Sözleşme maddeleri (Sözleşme + İmza S-c); arşivliler dahil. */
  contractClauses: ContractClause[];
  /** Satır yoksa varsayılan (pay `null`). */
  settings: ShopSettings;
}

/** Yalnız `deleted = 0` satırlar; `sort_index`i olan tablolar onunla, diğerleri ekleniş sırasıyla. */
function selectLive<T extends TableName>(db: Db, table: T): TableRowMap[T][] {
  const columns = TABLE_COLUMNS[table] as readonly string[];
  const order = columns.includes('sort_index') ? 'sort_index, rowid' : 'rowid';
  return db.all<TableRowMap[T]>(`SELECT ${columns.join(', ')} FROM ${table} WHERE deleted = 0 ORDER BY ${order}`);
}

function byId<T extends { id: string }>(rows: readonly T[]): Map<string, T> {
  return new Map(rows.map((row) => [row.id, row]));
}

function groupBy<T>(rows: readonly T[], key: (row: T) => string): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const row of rows) {
    const bucket = groups.get(key(row));
    if (bucket === undefined) groups.set(key(row), [row]);
    else bucket.push(row);
  }
  return groups;
}

/**
 * Bütün kayıtları yükler, arşivliler dahil (K4). Ağacı YUKARIDAN AŞAĞI kurar:
 * ebeveyni yüklenmemiş satır ağaca girmez, sessizce de düşmez; sayısı
 * `console.warn` ile basılır.
 */
export function loadAll(db: Db): PersistedState {
  const customerRows = selectLive(db, 'customers');
  const orderRows = selectLive(db, 'orders');
  const itemRows = selectLive(db, 'order_items');
  const paymentRows = selectLive(db, 'order_payments');
  const contractRows = selectLive(db, 'order_contracts');
  const roomRows = selectLive(db, 'rooms');
  const windowRows = selectLive(db, 'windows');
  const segmentRows = selectLive(db, 'width_segments');
  const layerRows = selectLive(db, 'product_layers');
  const attachmentRows = selectLive(db, 'rustik_attachments');
  const addonRows = selectLive(db, 'layer_addons');
  // Fiyat satırları (v27): ana satırla aynı `id`; yoksa fiyat alanları `null`.
  const orderPrices = byId(selectLive(db, 'order_prices'));
  const itemPrices = byId(selectLive(db, 'order_item_prices'));
  const layerPrices = byId(selectLive(db, 'layer_prices'));
  const addonPrices = byId(selectLive(db, 'addon_prices'));

  const customers = customerRows.map(rowToCustomer);
  const customerIds = new Set(customers.map((customer) => customer.id));

  const itemsByOrder = groupBy(itemRows, (row) => row.order_id);
  const paymentsByOrder = groupBy(paymentRows, (row) => row.order_id);
  const contractsByOrder = new Map(contractRows.map((row) => [row.order_id, row]));
  const roomsByOrder = groupBy(roomRows, (row) => row.order_id);
  const windowsByRoom = groupBy(windowRows, (row) => row.room_id);
  const segmentsByWindow = groupBy(segmentRows, (row) => row.window_id);
  const layersByWindow = groupBy(layerRows, (row) => row.window_id);
  const attachmentsByRustik = groupBy(attachmentRows, (row) => row.rustik_layer_id);
  const addonsByLayer = groupBy(addonRows, (row) => row.layer_id);

  const attached = { orders: 0, order_items: 0, order_payments: 0, order_contracts: 0, rooms: 0, windows: 0, width_segments: 0, product_layers: 0 };

  const orders: Order[] = [];
  for (const orderRow of orderRows) {
    if (!customerIds.has(orderRow.customer_id)) continue;
    attached.orders += 1;

    const rooms = (roomsByOrder.get(orderRow.id) ?? []).map((roomRow) => {
      attached.rooms += 1;
      const windows = (windowsByRoom.get(roomRow.id) ?? []).map((windowRow) => {
        attached.windows += 1;
        const segments = (segmentsByWindow.get(windowRow.id) ?? []).map((row) => {
          attached.width_segments += 1;
          return rowToSegment(row);
        });
        const layers = (layersByWindow.get(windowRow.id) ?? []).map((row) => {
          attached.product_layers += 1;
          return rowToLayer(
            row,
            (attachmentsByRustik.get(row.id) ?? []).map((attachment) => attachment.id),
            (addonsByLayer.get(row.id) ?? []).map((addon) => rowToAddon(addon, addonPrices.get(addon.id))),
            layerPrices.get(row.id),
          );
        });
        // Atama sırası saklanmaz (H2): pencere katman sırasına dizilir, store'daki biçimle aynı.
        const position = new Map(layers.map((layer, index) => [layer.id, index]));
        for (const layer of layers) {
          if (layer.type === 'rustik') {
            layer.attachedLayerIds.sort((a, b) => (position.get(a) ?? Infinity) - (position.get(b) ?? Infinity));
          }
        }
        return rowToWindow(windowRow, segments, layers);
      });
      return rowToRoom(roomRow, windows);
    });
    const items = (itemsByOrder.get(orderRow.id) ?? []).map((row) => {
      attached.order_items += 1;
      return rowToItem(row, itemPrices.get(row.id));
    });
    // Ekleme sırası (rowid) korunur, tarihe göre kararlı sıralanır (Teslim Revize AR).
    const payments = (paymentsByOrder.get(orderRow.id) ?? [])
      .map((row) => {
        attached.order_payments += 1;
        return rowToPayment(row);
      })
      .sort((a, b) => (a.paidOn < b.paidOn ? -1 : a.paidOn > b.paidOn ? 1 : 0));
    const contractRow = contractsByOrder.get(orderRow.id);
    let contract: Order['contract'] = null;
    if (contractRow !== undefined) {
      attached.order_contracts += 1;
      contract = rowToOrderContract(contractRow);
    }
    orders.push(rowToOrder(orderRow, orderPrices.get(orderRow.id), rooms, items, contract, payments));
  }

  const orphans: [string, number][] = [
    ['orders', orderRows.length - attached.orders],
    ['order_items', itemRows.length - attached.order_items],
    ['order_payments', paymentRows.length - attached.order_payments],
    ['order_contracts', contractRows.length - attached.order_contracts],
    ['rooms', roomRows.length - attached.rooms],
    ['windows', windowRows.length - attached.windows],
    ['width_segments', segmentRows.length - attached.width_segments],
    ['product_layers', layerRows.length - attached.product_layers],
  ];
  const orphanSummary = orphans.filter(([, count]) => count > 0);
  if (orphanSummary.length > 0) {
    console.warn(
      `loadAll: ebeveyni yüklenmeyen satırlar ağaca alınmadı — ${orphanSummary
        .map(([table, count]) => `${table}: ${count}`)
        .join(', ')}`,
    );
  }

  const fabricPrices = byId(selectLive(db, 'fabric_prices'));
  const variantPrices = byId(selectLive(db, 'variant_prices'));
  const fabrics = selectLive(db, 'fabrics').map((row) => rowToFabric(row, fabricPrices.get(row.id)));
  const pleatTypes = selectLive(db, 'pleat_types').map(rowToPleatType);
  const productVariants = selectLive(db, 'product_variants').map((row) => rowToProductVariant(row, variantPrices.get(row.id)));
  const contractClauses = selectLive(db, 'contract_clauses').map(rowToContractClause);
  const settingsRow = selectLive(db, 'shop_settings')[0];
  const settings = settingsRow === undefined ? defaultShopSettings() : rowToSettings(settingsRow);

  return { customers, orders, fabrics, pleatTypes, productVariants, contractClauses, settings };
}

/**
 * En büyük sipariş numarası, SİLİNMİŞLER DAHİL (Teslim D-b): `deleted` filtresi
 * yok, tombstone satırı numarasıyla veritabanında durur. `loadAll`ın yanında
 * çağrılır; store bunu `orderNumberFloor` olarak tutar. Hiç sipariş yoksa 0.
 */
export function loadMaxOrderNumber(db: Db): number {
  return db.all<{ n: number | null }>('SELECT MAX(number) AS n FROM orders')[0]?.n ?? 0;
}
