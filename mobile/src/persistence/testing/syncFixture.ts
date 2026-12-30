import type { Db } from '@shared/persistence/db';
import { applyRowOps } from '../applyRowOps';
import type { RowOp } from '../diff';
import { TABLES_PARENT_FIRST, type TableName, type TableRowMap } from '@shared/persistence/rows';

/**
 * Senkron testlerinin ortak fixture'ı (K4b): 23 yerel tablonun (17 ana + 6 fiyat) hepsinde en az bir satır. Bütün değerler
 * UYDURMA (gerçek kişi / pilot verisi yok); kimlikler UUID biçiminde (bulut `uuid` ister).
 * Satır tipleri yerel (`TableRowMap`): eşleme testleri doğrudan, kalıcılık testleri `seedFixture` ile kullanır.
 */
const id = (n: number): string => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

export const NOW = '2026-11-30T10:00:00.000Z';

export const IDS = {
  customer: id(1),
  order: id(2),
  order2: id(3),
  item: id(4),
  payment: id(5),
  contract: id(2), // sözleşme kaydının id'si = sipariş id'si
  room: id(6),
  window: id(7),
  segGlass: id(8),
  segWall: id(9),
  layerTul: id(10),
  layerFon: id(11),
  layerRustik: id(12),
  addon: id(13),
  fabric: id(14),
  pleat: id(15),
  variant: id(16),
  clause: id(17),
  customer2: id(18),
  brand: id(19),
} as const;

export const FIXTURE: { [T in TableName]: TableRowMap[T][] } = {
  customers: [
    { id: IDS.customer, name: 'Deneme Müşteri', phone: '0500 000 00 00', address: 'Örnek Mah. 1', created_at: NOW, archived_at: null },
    { id: IDS.customer2, name: 'İkinci Deneme', phone: null, address: null, created_at: NOW, archived_at: '2026-11-29T09:00:00.000Z' },
  ],
  brands: [
    {
      id: IDS.brand,
      name: 'Marka',
      supplier_name: 'Örnek Tedarik Ltd.',
      phone: '0500 000 00 01',
      email: null,
      address: null,
      note: 'Deneme',
      created_at: NOW,
      archived_at: null,
    },
  ],
  fabrics: [
    {
      id: IDS.fabric,
      category: 'fabric',
      brand: 'Marka',
      brand_id: IDS.brand,
      model: 'Model 1',
      color: 'Krem',
      unit: 'mt',
      last_used_at: '2026-11-25T08:00:00.000Z',
      created_at: NOW,
      archived_at: null,
    },
  ],
  fabric_prices: [{ id: IDS.fabric, unit_price: 120.5, price_updated_at: '2026-11-20T08:00:00.000Z' }],
  pleat_types: [{ id: IDS.pleat, sort_index: 0, name: 'Pileli', ratio: 2.5, archived_at: null }],
  product_variants: [
    { id: IDS.variant, product_type: 'tul', sort_index: 0, name: 'Düz tül', unit: 'mt', option_key: null, archived_at: null },
  ],
  variant_prices: [{ id: IDS.variant, unit_price: 80 }],
  contract_clauses: [{ id: IDS.clause, sort_index: 0, text: 'Teslim 20 gündür.', archived_at: null }],
  shop_settings: [
    {
      id: 'shop',
      fabric_allowance_cm: 20,
      shop_name: 'Deneme Perde',
      shop_address: 'Çarşı 5',
      shop_phone: '0212 000 00 00',
      shop_logo: 'data:image/png;base64,AAAA',
      shop_tax_office: 'Deneme VD',
      shop_tax_number: '0000000000',
      min_plise_m2: 1,
      min_mechanical_m2: 0.8,
      quantity_round_step: 0.1,
      ribbon_spacing_cm: 5,
      delivery_reminder_days: 2,
    },
  ],
  orders: [
    {
      id: IDS.order,
      customer_id: IDS.customer,
      number: 41,
      status: 'measuring',
      order_date: NOW,
      delivery_date: '2026-12-15',
      model_no: 'M-7',
      note: 'Deneme not',
      archived_at: null,
      locked_at: null,
      cancelled_at: null, installation_on: null, installation_time: null, completed_at: null, completion_kind: null, on_hold_at: null, on_hold_note: null, deposit_on: null,
      payment_terms: 'Peşin',
    },
    {
      id: IDS.order2,
      customer_id: IDS.customer,
      number: 42,
      status: 'draft',
      order_date: NOW,
      delivery_date: null,
      model_no: null,
      note: null,
      archived_at: null,
      locked_at: null,
      cancelled_at: null, installation_on: null, installation_time: null, completed_at: null, completion_kind: null, on_hold_at: null, on_hold_note: null, deposit_on: null,
      payment_terms: null,
    },
  ],
  order_prices: [
    {
      id: IDS.order,
      order_id: IDS.order,
      discount: 100,
      discount_percent: null,
      discount_divisor: 2,
      discount_includes_items: 1,
      deposit: 500.5,
      deposit_method: 'cash',
    },
    {
      id: IDS.order2,
      order_id: IDS.order2,
      discount: null,
      discount_percent: 10,
      discount_divisor: null,
      discount_includes_items: 0,
      deposit: null,
      deposit_method: null,
    },
  ],
  order_items: [
    { id: IDS.item, order_id: IDS.order, sort_index: 0, name: 'Aksesuar', quantity: 3, unit: 'adet', supply_status: 'ordered', supply_ordered_at: null },
  ],
  order_item_prices: [{ id: IDS.item, order_id: IDS.order, unit_price: 15.25 }],
  order_payments: [{ id: IDS.payment, order_id: IDS.order, paid_on: '2026-11-29', amount: 250, method: 'transfer' }],
  order_contracts: [
    {
      id: IDS.contract,
      order_id: IDS.order,
      snapshot: '{"clauses":["Madde 1"],"total":1000}',
      customer_signature: '{"strokes":[[1,2],[3,4]]}',
      customer_signed_at: NOW,
      seller_signature: null,
      seller_signed_at: null,
      customer_national_id: '00000000000',
      reopened_at: null,
    },
  ],
  rooms: [{ id: IDS.room, order_id: IDS.order, sort_index: 0, name: 'Salon' }],
  windows: [
    { id: IDS.window, room_id: IDS.room, order_id: IDS.order, sort_index: 0, left_height: 210, right_height: null, canvas_x: 1.5, canvas_y: 2, note: 'Pencere notu' },
  ],
  width_segments: [
    { id: IDS.segGlass, window_id: IDS.window, order_id: IDS.order, sort_index: 0, kind: 'glass', width: 120.5, note: null },
    { id: IDS.segWall, window_id: IDS.window, order_id: IDS.order, sort_index: 1, kind: 'wall', width: null, note: 'Parça notu' },
  ],
  product_layers: [
    {
      id: IDS.layerTul,
      window_id: IDS.window,
      order_id: IDS.order,
      sort_index: 0,
      type: 'tul',
      side: null,
      segment_id: null,
      width: 150,
      height: 200,
      note: null,
      fabric_id: IDS.fabric,
      variant_id: IDS.variant,
      pleat_type_id: IDS.pleat,
      quantity: 3.75,
      quantity_manual: 1,
      chain_side: null,
      included: 1,
      quantity_unit: null,
      options: '{"a":1,"b":[true,null]}',
      pair_id: null,
      pair_part: null,
      supply_status: 'in_shop', supply_ordered_at: null,
    },
    {
      id: IDS.layerFon,
      window_id: IDS.window,
      order_id: IDS.order,
      sort_index: 1,
      type: 'fon',
      side: 'left',
      segment_id: null,
      width: null,
      height: null,
      note: 'Fon notu',
      fabric_id: null,
      variant_id: null,
      pleat_type_id: null,
      quantity: null,
      quantity_manual: 0,
      chain_side: null,
      included: 0,
      quantity_unit: null,
      options: null,
      pair_id: null,
      pair_part: null,
      supply_status: 'not_ordered', supply_ordered_at: null,
    },
    {
      id: IDS.layerRustik,
      window_id: IDS.window,
      order_id: IDS.order,
      sort_index: 2,
      type: 'rustik',
      side: null,
      segment_id: null,
      width: 200,
      height: null,
      note: null,
      fabric_id: null,
      variant_id: null,
      pleat_type_id: null,
      quantity: 2,
      quantity_manual: 0,
      chain_side: null,
      included: 1,
      quantity_unit: 'mt',
      options: null,
      pair_id: null,
      pair_part: null,
      supply_status: 'not_ordered', supply_ordered_at: null,
    },
  ],
  layer_prices: [
    { id: IDS.layerTul, order_id: IDS.order, unit_price: 99.99 },
    { id: IDS.layerFon, order_id: IDS.order, unit_price: null },
    { id: IDS.layerRustik, order_id: IDS.order, unit_price: 40 },
  ],
  rustik_attachments: [{ id: IDS.layerTul, rustik_layer_id: IDS.layerRustik, order_id: IDS.order }],
  layer_addons: [
    {
      id: IDS.addon,
      layer_id: IDS.layerTul,
      order_id: IDS.order,
      sort_index: 0,
      name: 'Kurdele',
      unit: 'mt',
      quantity: 4,
      source: 'manual',
      supply_status: 'not_ordered', supply_ordered_at: null,
    },
  ],
  addon_prices: [{ id: IDS.addon, order_id: IDS.order, unit_price: 5.5 }],
};

/** Ebeveyn önce yazım sırası (FK açık). */
export const SEED_ORDER: readonly TableName[] = TABLES_PARENT_FIRST;

/** Fixture'ı gerçek yazım kapısıyla yazar: bütün satırlar `sync_pending = 1`, `sync_rev = 1`. */
export function seedFixture(db: Db, now: string = NOW): void {
  const ops: RowOp[] = SEED_ORDER.flatMap((table) =>
    FIXTURE[table].map((row) => ({ kind: 'upsert', table, row }) as RowOp),
  );
  applyRowOps(db, ops, now);
}

/** Bekleyen işaretlerini kaldırır (çekilmiş / gönderilmiş durum benzetimi). */
export function clearPending(db: Db): void {
  for (const table of SEED_ORDER) {
    db.run(`UPDATE ${table} SET sync_pending = 0, sync_changed_at = NULL`, []);
  }
}
