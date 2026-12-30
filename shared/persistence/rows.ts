import type { Brand } from '../domain/brand';
import type { CatalogCategory, Fabric, PleatType, ProductVariant, ShopSettings } from '../domain/catalog';
import { parseContractSnapshot, type OrderContract } from '../domain/contract';
import type { ContractClause } from '../domain/contractClause';
import { isSupplyStatus, type SupplyStatus } from '../domain/supplyStatus';
import { parseSignature, type Signature } from '../domain/signature';
import { SHOP_SETTINGS_ID } from '../domain/catalog';
import type { Customer } from '../domain/customer';
import { normalizePaymentMethod, type Order, type OrderItem, type OrderPayment, type CompletionKind, type OrderStatus } from '../domain/order';
import { parseProductOptions, serializeProductOptions } from '../domain/productOptions';
import type {
  CurtainSide,
  DuvarKagidiLayer,
  FabricUnit,
  FonLayer,
  GuneslikLayer,
  LayerAddon,
  MechanicalLayer,
  PairPart,
  Pricing,
  ProductLayer,
  ProductType,
  QuantityUnit,
  Room,
  RustikLayer,
  SegmentKind,
  TulLayer,
  WidthSegment,
  Window,
} from '../domain/types';

/**
 * Satır tipleri + domain <-> satır eşlemesi (contract §3, §3a, §4).
 *
 * Satır tipleri yalnız domain'in bildiği kolonları taşır. `firm_id`,
 * `updated_at`, `deleted` kalıcılık katmanına aittir: `applyRowOps` yazar,
 * `loadAll` `deleted = 0` süzer; domain bunları görmez (§3a son satır).
 * Ölçü kolonları `number | null`: boş ölçü `NULL`dur, `0` değil.
 */

export type TableName =
  | 'customers'
  | 'orders'
  | 'order_items'
  | 'order_payments'
  | 'order_contracts'
  | 'rooms'
  | 'windows'
  | 'width_segments'
  | 'product_layers'
  | 'rustik_attachments'
  | 'layer_addons'
  | 'brands'
  | 'fabrics'
  | 'pleat_types'
  | 'product_variants'
  | 'contract_clauses'
  | 'shop_settings'
  // Fiyat tabloları (v27, Senkron K4b2): bulutla aynı ad; `id` ana satırınkiyle aynı.
  | 'order_prices'
  | 'layer_prices'
  | 'addon_prices'
  | 'order_item_prices'
  | 'fabric_prices'
  | 'variant_prices';

/**
 * Bütün yerel tablolar, EBEVEYN ÖNCE (FK): yazım, çekme, kopyalama ve okuma sırası. Her fiyat tablosu ana
 * tablosundan hemen sonra. Parçalar katmanlardan önce (`segment_id`); kumaş, pile ve perde türü katmanlardan önce.
 */
export const TABLES_PARENT_FIRST: readonly TableName[] = [
  'customers',
  'brands',
  'fabrics',
  'fabric_prices',
  'pleat_types',
  'product_variants',
  'variant_prices',
  'contract_clauses',
  'shop_settings',
  'orders',
  'order_prices',
  'order_contracts',
  'order_items',
  'order_item_prices',
  'order_payments',
  'rooms',
  'windows',
  'width_segments',
  'product_layers',
  'layer_prices',
  'rustik_attachments',
  'layer_addons',
  'addon_prices',
];

/** Altı fiyat tablosu (v27); her biri ana tablosuyla aynı `id`yi taşır. */
export const PRICE_TABLE_NAMES: readonly TableName[] = [
  'order_prices',
  'layer_prices',
  'addon_prices',
  'order_item_prices',
  'fabric_prices',
  'variant_prices',
];

export interface CustomerRow {
  id: string;
  name: string;
  phone: string | null;
  address: string | null;
  created_at: string;
  archived_at: string | null;
}

export interface OrderRow {
  id: string;
  customer_id: string;
  number: number;
  status: OrderStatus;
  order_date: string;
  delivery_date: string | null;
  model_no: string | null;
  note: string | null;
  archived_at: string | null;
  locked_at: string | null;
  payment_terms: string | null;
  /** İptal anı (Teslim Revize BE); `NULL` = iptal değil. */
  cancelled_at: string | null;
  /** Montaj günü, `YYYY-MM-DD` (v32). */
  installation_on: string | null;
  installation_time: string | null;
  completed_at: string | null;
  completion_kind: CompletionKind | null;
  on_hold_at: string | null;
  on_hold_note: string | null;
  deposit_on: string | null;
}

/** Siparişin iskonto ve kaporası (v27): `id` = `order_id` = sipariş kimliği. */
export interface OrderPriceRow {
  id: string;
  order_id: string;
  discount: number | null;
  discount_percent: number | null;
  discount_divisor: number | null;
  discount_includes_items: 0 | 1;
  deposit: number | null;
  deposit_method: string | null;
}

/** Fiyat satırlarının ortak biçimi: ana satırla aynı `id`, `unit_price` boşsa `NULL` (kural 1). */
export interface LayerPriceRow {
  id: string;
  order_id: string;
  unit_price: number | null;
}

export interface AddonPriceRow {
  id: string;
  order_id: string;
  unit_price: number | null;
}

export interface OrderItemPriceRow {
  id: string;
  order_id: string;
  unit_price: number | null;
}

export interface FabricPriceRow {
  id: string;
  unit_price: number | null;
  price_updated_at: string | null;
}

export interface VariantPriceRow {
  id: string;
  unit_price: number | null;
}

export interface OrderItemRow {
  id: string;
  order_id: string;
  sort_index: number;
  name: string;
  quantity: number | null;
  unit: FabricUnit;
  supply_status: SupplyStatus;
  /** v31: sipariş tarihi; yalnız sunucu yazar (`SERVER_ONLY_COLUMNS`). */
  supply_ordered_at: string | null;
}

export interface OrderPaymentRow {
  id: string;
  order_id: string;
  paid_on: string;
  amount: number;
  method: string | null;
}

export interface RoomRow {
  id: string;
  order_id: string;
  sort_index: number;
  name: string;
}

export interface WindowRow {
  id: string;
  room_id: string;
  /** Sipariş (v27): oda zincirinden türer, buluta bire bir gider. */
  order_id: string;
  sort_index: number;
  left_height: number | null;
  right_height: number | null;
  canvas_x: number;
  canvas_y: number;
  note: string | null;
}

export interface WidthSegmentRow {
  id: string;
  window_id: string;
  order_id: string;
  sort_index: number;
  kind: SegmentKind;
  width: number | null;
  note: string | null;
}

export interface ProductLayerRow {
  id: string;
  window_id: string;
  order_id: string;
  sort_index: number;
  type: ProductType;
  side: CurtainSide | null;
  segment_id: string | null;
  width: number | null;
  height: number | null;
  note: string | null;
  fabric_id: string | null;
  /** Perde türü (v19, Revize V2); `NULL` = tür yok. */
  variant_id: string | null;
  pleat_type_id: string | null;
  quantity: number | null;
  quantity_manual: 0 | 1;
  chain_side: CurtainSide | null;
  included: 0 | 1;
  /**
   * Miktar birimi. Rustikte hep dolu (H4); diğerlerinde `NULL` = ürünün varsayılan birimi, dolu = kayıt
   * varsayılandan farklı birimdeydi (Revize R, v17: `'mt' | 'm2' | 'adet'`).
   */
  quantity_unit: 'mt' | 'm2' | 'adet' | null;
  /** Seçenekler JSON (v15, L4); `NULL` = seçim yok (varsayılan) ya da seçeneği olmayan tip. */
  options: string | null;
  /** Bitişik bölme çifti (v15, L3): ikisi de `NULL` = tek katman. */
  pair_id: string | null;
  pair_part: PairPart | null;
  /** Ürün durumu (v22, Revize AK). */
  supply_status: SupplyStatus;
  /** v31: sipariş tarihi; yalnız sunucu yazar (`SERVER_ONLY_COLUMNS`). */
  supply_ordered_at: string | null;
}

/** Katmanın ek kalemi (v15, L6). `layer_id` katmana bağlar; sıra `sort_index`. */
export interface LayerAddonRow {
  id: string;
  layer_id: string;
  order_id: string;
  sort_index: number;
  name: string;
  unit: QuantityUnit;
  quantity: number | null;
  source: LayerAddon['source'];
  supply_status: SupplyStatus;
  /** v31: sipariş tarihi; yalnız sunucu yazar (`SERVER_ONLY_COLUMNS`). */
  supply_ordered_at: string | null;
}

/**
 * Rustiğe atanmış perde (v12, H2). `id` = atanan tül/fonun kimliği: bir perde en çok
 * bir rustikte olduğundan doğal anahtar bu (tek `id` sütunlu diff/upsert düzeni korunur).
 */
export interface RustikAttachmentRow {
  id: string;
  rustik_layer_id: string;
  order_id: string;
}

/** Marka (v28, Teslim Revize BB). */
export interface BrandRow {
  id: string;
  name: string;
  supplier_name: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  note: string | null;
  created_at: string;
  archived_at: string | null;
}

export interface FabricRow {
  id: string;
  category: CatalogCategory;
  brand: string;
  /** Bağlı marka (v28); sunucu tetiği metinden bağlar, yerelde yeni kayıtta `null` itilir. */
  brand_id: string | null;
  model: string;
  color: string | null;
  unit: FabricUnit;
  last_used_at: string | null;
  created_at: string;
  archived_at: string | null;
}

export interface PleatTypeRow {
  id: string;
  sort_index: number;
  name: string;
  ratio: number;
  archived_at: string | null;
}

/** Perde türü (v19, Revize V2). */
export interface ProductVariantRow {
  id: string;
  product_type: ProductType;
  sort_index: number;
  name: string;
  unit: FabricUnit;
  option_key: string | null;
  archived_at: string | null;
}

/** Sözleşme kaydı (v8). `id` = sipariş kimliği; imzalar ve görüntü JSON metni. */
export interface OrderContractRow {
  id: string;
  order_id: string;
  snapshot: string;
  customer_signature: string | null;
  customer_signed_at: string | null;
  seller_signature: string | null;
  seller_signed_at: string | null;
  customer_national_id: string | null;
  reopened_at: string | null;
}

export interface ContractClauseRow {
  id: string;
  sort_index: number;
  text: string;
  archived_at: string | null;
}

export interface ShopSettingsRow {
  id: string;
  fabric_allowance_cm: number | null;
  shop_name: string | null;
  shop_address: string | null;
  shop_phone: string | null;
  shop_logo: string | null;
  shop_tax_office: string | null;
  shop_tax_number: string | null;
  min_plise_m2: number | null;
  min_mechanical_m2: number | null;
  quantity_round_step: number | null;
  ribbon_spacing_cm: number | null;
  delivery_reminder_days: number | null;
}

/** Tablo adından satır tipine. */
export interface TableRowMap {
  customers: CustomerRow;
  orders: OrderRow;
  order_items: OrderItemRow;
  order_payments: OrderPaymentRow;
  order_contracts: OrderContractRow;
  rooms: RoomRow;
  windows: WindowRow;
  width_segments: WidthSegmentRow;
  product_layers: ProductLayerRow;
  rustik_attachments: RustikAttachmentRow;
  layer_addons: LayerAddonRow;
  brands: BrandRow;
  fabrics: FabricRow;
  pleat_types: PleatTypeRow;
  product_variants: ProductVariantRow;
  contract_clauses: ContractClauseRow;
  shop_settings: ShopSettingsRow;
  order_prices: OrderPriceRow;
  layer_prices: LayerPriceRow;
  addon_prices: AddonPriceRow;
  order_item_prices: OrderItemPriceRow;
  fabric_prices: FabricPriceRow;
  variant_prices: VariantPriceRow;
}

/** Bir satırın tablosu ve kimliğiyle birlikte hali: fark hesabının birimi. */
export type TableRowEntry = {
  [T in TableName]: { table: T; id: string; row: TableRowMap[T] };
}[TableName];

/** Tabloların kolon listesi (`id` dahil) — `loadAll` SELECT'i ve `applyRowOps` buradan yazar. */
export const TABLE_COLUMNS: { [T in TableName]: readonly (keyof TableRowMap[T] & string)[] } = {
  customers: ['id', 'name', 'phone', 'address', 'created_at', 'archived_at'],
  orders: [
    'id',
    'customer_id',
    'number',
    'status',
    'order_date',
    'delivery_date',
    'model_no',
    'note',
    'archived_at',
    'locked_at',
    'payment_terms',
    'cancelled_at',
    'installation_on',
    'installation_time',
    'completed_at',
    'completion_kind',
    'on_hold_at',
    'on_hold_note',
    'deposit_on',
  ],
  order_items: ['id', 'order_id', 'sort_index', 'name', 'quantity', 'unit', 'supply_status', 'supply_ordered_at'],
  order_payments: ['id', 'order_id', 'paid_on', 'amount', 'method'],
  order_contracts: [
    'id',
    'order_id',
    'snapshot',
    'customer_signature',
    'customer_signed_at',
    'seller_signature',
    'seller_signed_at',
    'customer_national_id',
    'reopened_at',
  ],
  rooms: ['id', 'order_id', 'sort_index', 'name'],
  windows: ['id', 'room_id', 'order_id', 'sort_index', 'left_height', 'right_height', 'canvas_x', 'canvas_y', 'note'],
  width_segments: ['id', 'window_id', 'order_id', 'sort_index', 'kind', 'width', 'note'],
  product_layers: [
    'id',
    'window_id',
    'order_id',
    'sort_index',
    'type',
    'side',
    'segment_id',
    'width',
    'height',
    'note',
    'fabric_id',
    'variant_id',
    'pleat_type_id',
    'quantity',
    'quantity_manual',
    'chain_side',
    'included',
    'quantity_unit',
    'options',
    'pair_id',
    'pair_part',
    'supply_status',
    'supply_ordered_at',
  ],
  rustik_attachments: ['id', 'rustik_layer_id', 'order_id'],
  layer_addons: ['id', 'layer_id', 'order_id', 'sort_index', 'name', 'unit', 'quantity', 'source', 'supply_status', 'supply_ordered_at'],
  brands: ['id', 'name', 'supplier_name', 'phone', 'email', 'address', 'note', 'created_at', 'archived_at'],
  fabrics: [
    'id',
    'category',
    'brand',
    'brand_id',
    'model',
    'color',
    'unit',
    'last_used_at',
    'created_at',
    'archived_at',
  ],
  pleat_types: ['id', 'sort_index', 'name', 'ratio', 'archived_at'],
  product_variants: ['id', 'product_type', 'sort_index', 'name', 'unit', 'option_key', 'archived_at'],
  contract_clauses: ['id', 'sort_index', 'text', 'archived_at'],
  shop_settings: [
    'id',
    'fabric_allowance_cm',
    'shop_name',
    'shop_address',
    'shop_phone',
    'shop_logo',
    'shop_tax_office',
    'shop_tax_number',
    'min_plise_m2',
    'min_mechanical_m2',
    'quantity_round_step',
    'ribbon_spacing_cm',
    'delivery_reminder_days',
  ],
  order_prices: [
    'id',
    'order_id',
    'discount',
    'discount_percent',
    'discount_divisor',
    'discount_includes_items',
    'deposit',
    'deposit_method',
  ],
  layer_prices: ['id', 'order_id', 'unit_price'],
  addon_prices: ['id', 'order_id', 'unit_price'],
  order_item_prices: ['id', 'order_id', 'unit_price'],
  fabric_prices: ['id', 'unit_price', 'price_updated_at'],
  variant_prices: ['id', 'unit_price'],
};

/**
 * Yalnız sunucunun yazdığı sütunlar (Ürün Takibi UT1): çekmede okunur ve yerelde saklanır; push yüküne girmez,
 * satır farkı sayılmaz, yerel güncelleme üzerine yazmaz.
 */
export const SERVER_ONLY_COLUMNS: ReadonlySet<string> = new Set(['supply_ordered_at']);

/** İki yerel satır, sunucu sütunları dışında aynı mı. */
export function sameLocalRow(a: object, b: object): boolean {
  const left = a as Record<string, unknown>;
  const right = b as Record<string, unknown>;
  const keys = Object.keys(left);
  if (keys.length !== Object.keys(right).length) return false;
  return keys.every((key) => SERVER_ONLY_COLUMNS.has(key) || left[key] === right[key]);
}

// ---------------------------------------------------------------------------
// domain -> satır

export function customerToRow(customer: Customer): CustomerRow {
  return {
    id: customer.id,
    name: customer.name,
    phone: customer.phone,
    address: customer.address,
    created_at: customer.createdAt,
    archived_at: customer.archivedAt,
  };
}

export function orderToRow(order: Order): OrderRow {
  return {
    id: order.id,
    customer_id: order.customerId,
    number: order.number,
    status: order.status,
    order_date: order.orderDate,
    delivery_date: order.deliveryDate,
    model_no: order.modelNo,
    note: order.note,
    archived_at: order.archivedAt,
    locked_at: order.lockedAt,
    payment_terms: order.paymentTerms,
    cancelled_at: order.cancelledAt,
    installation_on: order.installationOn,
    installation_time: order.installationTime,
    completed_at: order.completedAt,
    completion_kind: order.completionKind,
    on_hold_at: order.onHoldAt,
    on_hold_note: order.onHoldNote,
    deposit_on: order.depositOn,
  };
}

export function orderPriceToRow(order: Order): OrderPriceRow {
  return {
    id: order.id,
    order_id: order.id,
    discount: order.discount,
    discount_percent: order.discountPercent,
    discount_divisor: order.discountDivisor,
    discount_includes_items: order.discountIncludesItems ? (1 as const) : (0 as const),
    deposit: order.deposit,
    deposit_method: order.depositMethod,
  };
}

/** `sortIndex` domain'de yok: `items` dizisindeki indeks (katmanlarla aynı kalıp). */
export function itemToRow(item: OrderItem, orderId: string, sortIndex: number): OrderItemRow {
  return {
    id: item.id,
    order_id: orderId,
    sort_index: sortIndex,
    name: item.name,
    quantity: item.quantity,
    unit: item.unit,
    supply_status: item.supplyStatus,
    supply_ordered_at: item.supplyOrderedAt,
  };
}

export function itemPriceToRow(item: OrderItem, orderId: string): OrderItemPriceRow {
  return { id: item.id, order_id: orderId, unit_price: item.unitPrice };
}

export function paymentToRow(payment: OrderPayment, orderId: string): OrderPaymentRow {
  return { id: payment.id, order_id: orderId, paid_on: payment.paidOn, amount: payment.amount, method: payment.method };
}

const signatureJson = (signature: Signature | null): string | null =>
  signature === null ? null : JSON.stringify({ width: signature.width, height: signature.height, strokes: signature.strokes });

/** Sözleşme satırı: `id` sipariş kimliğidir. İmza yalnız üç alanla yazılır (S-b). */
export function orderContractToRow(orderId: string, contract: OrderContract): OrderContractRow {
  return {
    id: orderId,
    order_id: orderId,
    snapshot: JSON.stringify(contract.snapshot),
    customer_signature: signatureJson(contract.customerSignature),
    customer_signed_at: contract.customerSignedAt,
    seller_signature: signatureJson(contract.sellerSignature),
    seller_signed_at: contract.sellerSignedAt,
    customer_national_id: contract.customerNationalId,
    reopened_at: contract.reopenedAt,
  };
}

export function roomToRow(room: Room, orderId: string): RoomRow {
  return { id: room.id, order_id: orderId, sort_index: room.sortIndex, name: room.name };
}

export function windowToRow(win: Window, roomId: string, orderId: string): WindowRow {
  return {
    id: win.id,
    room_id: roomId,
    order_id: orderId,
    sort_index: win.sortIndex,
    left_height: win.leftHeight,
    right_height: win.rightHeight,
    canvas_x: win.canvasPosition.x,
    canvas_y: win.canvasPosition.y,
    note: win.note,
  };
}

export function segmentToRow(segment: WidthSegment, windowId: string, orderId: string): WidthSegmentRow {
  return {
    id: segment.id,
    window_id: windowId,
    order_id: orderId,
    sort_index: segment.sortIndex,
    kind: segment.kind,
    width: segment.width,
    note: segment.note,
  };
}

/** Rustiğin her atanan perdesi için bir satır (v12); rustik olmayan katman satır üretmez. */
export function rustikAttachmentRows(layer: ProductLayer, orderId: string): TableRowEntry[] {
  if (layer.type !== 'rustik') return [];
  return layer.attachedLayerIds.map(
    (id): TableRowEntry => ({
      table: 'rustik_attachments',
      id,
      row: { id, rustik_layer_id: layer.id, order_id: orderId },
    })
  );
}

/** Katmanın her ek kalemi için bir ana satır + bir fiyat satırı (v15 L6, v27); `sort_index` kalemin dizideki yeri. */
export function layerAddonRows(layer: ProductLayer, orderId: string): TableRowEntry[] {
  return layer.addons.flatMap((addon, index): TableRowEntry[] => [
    {
      table: 'layer_addons',
      id: addon.id,
      row: {
        id: addon.id,
        layer_id: layer.id,
        order_id: orderId,
        sort_index: index,
        name: addon.name,
        unit: addon.unit,
        quantity: addon.quantity,
        source: addon.source,
        supply_status: addon.supplyStatus,
        supply_ordered_at: addon.supplyOrderedAt,
      },
    },
    { table: 'addon_prices', id: addon.id, row: { id: addon.id, order_id: orderId, unit_price: addon.unitPrice } },
  ]);
}

/** `sortIndex` domain'de yok: `productLayers` dizisindeki indeks (§3a). */
export function layerToRow(layer: ProductLayer, windowId: string, sortIndex: number, orderId: string): ProductLayerRow {
  const base = {
    id: layer.id,
    window_id: windowId,
    order_id: orderId,
    sort_index: sortIndex,
    type: layer.type,
    width: layer.width,
    // Rustikte yükseklik yok (B-d): `height` NULL.
    height: layer.type === 'rustik' ? null : layer.height,
    note: layer.note,
    fabric_id: layer.pricing.fabricId,
    variant_id: layer.pricing.variantId,
    pleat_type_id: layer.pricing.pleatTypeId,
    quantity: layer.pricing.quantity,
    quantity_manual: layer.pricing.quantityManual ? (1 as const) : (0 as const),
    included: layer.included ? (1 as const) : (0 as const),
    supply_status: layer.supplyStatus,
    supply_ordered_at: layer.supplyOrderedAt,
    // Birim: rustikte hep (H4, kayıt yokken 'mt'); diğerlerinde yalnız varsayılandan farklıysa (Revize R), yoksa NULL.
    quantity_unit: layer.type === 'rustik' ? (layer.pricing.unit ?? ('mt' as const)) : (layer.pricing.unit ?? null),
    // Seçenek yalnız seçeneği olan tipte; varsayılana eşitse `NULL` (satır temiz kalır).
    options: serializeProductOptions(layer.type, 'options' in layer ? layer.options : null),
  };
  const noPair = { pair_id: null, pair_part: null };
  switch (layer.type) {
    case 'tul':
    case 'guneslik':
    case 'rustik':
    case 'duvar_kagidi':
      return { ...base, side: null, segment_id: null, chain_side: null, ...noPair };
    case 'fon':
      // Fonun duvarı (M6): `NULL` = pencere kenarı.
      return { ...base, side: layer.side, segment_id: layer.segmentId, chain_side: null, ...noPair };
    default:
      return {
        ...base,
        side: null,
        segment_id: layer.segmentId,
        chain_side: layer.chainSide,
        pair_id: layer.pairId,
        pair_part: layer.pairPart,
      };
  }
}

export function layerPriceToRow(layer: ProductLayer, orderId: string): LayerPriceRow {
  return { id: layer.id, order_id: orderId, unit_price: layer.pricing.unitPrice };
}

export function fabricToRow(fabric: Fabric): FabricRow {
  return {
    id: fabric.id,
    category: fabric.category,
    brand: fabric.brand,
    brand_id: fabric.brandId,
    model: fabric.model,
    color: fabric.color,
    unit: fabric.unit,
    last_used_at: fabric.lastUsedAt,
    created_at: fabric.createdAt,
    archived_at: fabric.archivedAt,
  };
}

export function brandToRow(brand: Brand): BrandRow {
  return {
    id: brand.id,
    name: brand.name,
    supplier_name: brand.supplierName,
    phone: brand.phone,
    email: brand.email,
    address: brand.address,
    note: brand.note,
    created_at: brand.createdAt,
    archived_at: brand.archivedAt,
  };
}

export function fabricPriceToRow(fabric: Fabric): FabricPriceRow {
  return { id: fabric.id, unit_price: fabric.unitPrice, price_updated_at: fabric.priceUpdatedAt };
}

export function pleatTypeToRow(pleat: PleatType): PleatTypeRow {
  return {
    id: pleat.id,
    sort_index: pleat.sortIndex,
    name: pleat.name,
    ratio: pleat.ratio,
    archived_at: pleat.archivedAt,
  };
}

export function productVariantToRow(variant: ProductVariant): ProductVariantRow {
  return {
    id: variant.id,
    product_type: variant.productType,
    sort_index: variant.sortIndex,
    name: variant.name,
    unit: variant.unit,
    option_key: variant.optionKey,
    archived_at: variant.archivedAt,
  };
}

export function variantPriceToRow(variant: ProductVariant): VariantPriceRow {
  return { id: variant.id, unit_price: variant.unitPrice };
}

export function contractClauseToRow(clause: ContractClause): ContractClauseRow {
  return { id: clause.id, sort_index: clause.sortIndex, text: clause.text, archived_at: clause.archivedAt };
}

/** Ayar tek satırdır, kimliği sabit (`shop`). */
export function settingsToRow(settings: ShopSettings): ShopSettingsRow {
  return {
    id: SHOP_SETTINGS_ID,
    fabric_allowance_cm: settings.fabricAllowanceCm,
    shop_name: settings.shopName,
    shop_address: settings.shopAddress,
    shop_phone: settings.shopPhone,
    shop_logo: settings.shopLogo,
    shop_tax_office: settings.shopTaxOffice,
    shop_tax_number: settings.shopTaxNumber,
    min_plise_m2: settings.minPliseM2,
    min_mechanical_m2: settings.minMechanicalM2,
    quantity_round_step: settings.quantityRoundStep,
    ribbon_spacing_cm: settings.ribbonSpacingCm,
    delivery_reminder_days: settings.deliveryReminderDays,
  };
}

/**
 * Bir odanın altındaki bütün satırları (oda, pencereler, parçalar, katmanlar)
 * ebeveyn önce sırayla ekler. `diff` ve gidiş-dönüş testi bunu kullanır.
 */
export function flattenRoom(room: Room, orderId: string, into: TableRowEntry[]): void {
  into.push({ table: 'rooms', id: room.id, row: roomToRow(room, orderId) });
  for (const win of room.windows) {
    into.push({ table: 'windows', id: win.id, row: windowToRow(win, room.id, orderId) });
    for (const segment of win.widthSegments) {
      into.push({ table: 'width_segments', id: segment.id, row: segmentToRow(segment, win.id, orderId) });
    }
    win.productLayers.forEach((layer, index) => {
      into.push({ table: 'product_layers', id: layer.id, row: layerToRow(layer, win.id, index, orderId) });
      into.push({ table: 'layer_prices', id: layer.id, row: layerPriceToRow(layer, orderId) });
    });
    // Atamalar ve ek kalemler bütün katman satırlarından sonra (FK); `diff` zaten tablo sırasıyla yazar.
    for (const layer of win.productLayers) into.push(...rustikAttachmentRows(layer, orderId), ...layerAddonRows(layer, orderId));
  }
}

/** Siparişin kendisi + bütün torunları. */
export function flattenOrder(order: Order, into: TableRowEntry[]): void {
  into.push({ table: 'orders', id: order.id, row: orderToRow(order) });
  into.push({ table: 'order_prices', id: order.id, row: orderPriceToRow(order) });
  order.items.forEach((item, index) => {
    into.push({ table: 'order_items', id: item.id, row: itemToRow(item, order.id, index) });
    into.push({ table: 'order_item_prices', id: item.id, row: itemPriceToRow(item, order.id) });
  });
  for (const payment of order.payments) {
    into.push({ table: 'order_payments', id: payment.id, row: paymentToRow(payment, order.id) });
  }
  if (order.contract !== null) {
    into.push({ table: 'order_contracts', id: order.id, row: orderContractToRow(order.id, order.contract) });
  }
  for (const room of order.rooms) flattenRoom(room, order.id, into);
}

// ---------------------------------------------------------------------------
// satır -> domain

export function rowToCustomer(row: CustomerRow): Customer {
  return {
    id: row.id,
    name: row.name,
    phone: row.phone,
    address: row.address,
    createdAt: row.created_at,
    archivedAt: row.archived_at,
  };
}

export function rowToSegment(row: WidthSegmentRow): WidthSegment {
  return { id: row.id, sortIndex: row.sort_index, kind: row.kind, width: row.width, note: row.note };
}

/** Fiyat satırı yoksa (olmamalı) fiyat alanları `null`: boş ölçü gibi, `0` değil. */
export function rowToBrand(row: BrandRow): Brand {
  return {
    id: row.id,
    name: row.name,
    supplierName: row.supplier_name,
    phone: row.phone,
    email: row.email,
    address: row.address,
    note: row.note,
    createdAt: row.created_at,
    archivedAt: row.archived_at,
  };
}

export function rowToFabric(row: FabricRow, price?: FabricPriceRow): Fabric {
  return {
    id: row.id,
    category: row.category,
    brand: row.brand,
    brandId: row.brand_id,
    model: row.model,
    color: row.color,
    unit: row.unit,
    unitPrice: price?.unit_price ?? null,
    priceUpdatedAt: price?.price_updated_at ?? null,
    lastUsedAt: row.last_used_at,
    createdAt: row.created_at,
    archivedAt: row.archived_at,
  };
}

export function rowToPleatType(row: PleatTypeRow): PleatType {
  return { id: row.id, sortIndex: row.sort_index, name: row.name, ratio: row.ratio, archivedAt: row.archived_at };
}

export function rowToProductVariant(row: ProductVariantRow, price?: VariantPriceRow): ProductVariant {
  return {
    id: row.id,
    productType: row.product_type,
    sortIndex: row.sort_index,
    name: row.name,
    unit: row.unit,
    unitPrice: price?.unit_price ?? null,
    optionKey: row.option_key,
    archivedAt: row.archived_at,
  };
}

export function rowToContractClause(row: ContractClauseRow): ContractClause {
  return { id: row.id, sortIndex: row.sort_index, text: row.text, archivedAt: row.archived_at };
}

export function rowToSettings(row: ShopSettingsRow): ShopSettings {
  return {
    fabricAllowanceCm: row.fabric_allowance_cm,
    shopName: row.shop_name,
    shopAddress: row.shop_address,
    shopPhone: row.shop_phone,
    shopLogo: row.shop_logo,
    shopTaxOffice: row.shop_tax_office,
    shopTaxNumber: row.shop_tax_number,
    minPliseM2: row.min_plise_m2,
    minMechanicalM2: row.min_mechanical_m2,
    quantityRoundStep: row.quantity_round_step,
    ribbonSpacingCm: row.ribbon_spacing_cm,
    deliveryReminderDays: row.delivery_reminder_days,
  };
}

/** Geçersiz değer (CHECK zaten engeller) sessizce `not_ordered`a düşer. */
function readStatus(value: unknown): SupplyStatus {
  return isSupplyStatus(value) ? value : 'not_ordered';
}

export function rowToAddon(row: LayerAddonRow, price?: AddonPriceRow): LayerAddon {
  return {
    id: row.id,
    name: row.name,
    unit: row.unit,
    quantity: row.quantity,
    unitPrice: price?.unit_price ?? null,
    source: row.source,
    supplyStatus: readStatus(row.supply_status),
    supplyOrderedAt: row.supply_ordered_at ?? null,
  };
}

export function rowToLayer(
  row: ProductLayerRow,
  attachedLayerIds: readonly string[] = [],
  addons: readonly LayerAddon[] = [],
  price?: LayerPriceRow,
): ProductLayer {
  const included = row.included === 1;
  const pricing: Pricing = {
    fabricId: row.fabric_id,
    variantId: row.variant_id,
    pleatTypeId: row.pleat_type_id,
    quantity: row.quantity,
    quantityManual: row.quantity_manual === 1,
    unitPrice: price?.unit_price ?? null,
    // Varsayılan birimde alan eklenmez (Revize R): eski kayıtlar aynen kalır.
    ...(row.quantity_unit === null ? {} : { unit: row.quantity_unit }),
  };
  const common = { id: row.id, pricing, note: row.note, included, supplyStatus: readStatus(row.supply_status), supplyOrderedAt: row.supply_ordered_at ?? null, addons: [...addons] };
  switch (row.type) {
    case 'tul':
      return {
        ...common,
        type: 'tul',
        width: row.width,
        height: row.height,
        options: parseProductOptions('tul', row.options),
      } satisfies TulLayer;
    case 'guneslik':
      return { ...common, type: 'guneslik', width: row.width, height: row.height, options: parseProductOptions('guneslik', row.options) } satisfies GuneslikLayer;
    case 'duvar_kagidi':
      return { ...common, type: 'duvar_kagidi', width: row.width, height: row.height } satisfies DuvarKagidiLayer;
    case 'rustik':
      return {
        ...common,
        type: 'rustik',
        width: row.width,
        attachedLayerIds: [...attachedLayerIds],
        pricing: { ...pricing, unit: row.quantity_unit ?? 'mt' },
      } satisfies RustikLayer;
    case 'fon':
      // CHECK (type = 'fon') = (side IS NOT NULL): fonda `side` her zaman dolu.
      return {
        ...common,
        type: 'fon',
        side: row.side as CurtainSide,
        segmentId: row.segment_id,
        width: row.width,
        height: row.height,
        options: parseProductOptions('fon', row.options),
      } satisfies FonLayer;
    default: {
      const mechanical = {
        ...common,
        width: row.width,
        height: row.height,
        segmentId: row.segment_id,
        chainSide: row.chain_side,
        pairId: row.pair_id,
        pairPart: row.pair_part,
      };
      switch (row.type) {
        case 'stor':
          return { ...mechanical, type: 'stor', options: parseProductOptions('stor', row.options) };
        case 'dikey_stor':
          return { ...mechanical, type: 'dikey_stor', options: parseProductOptions('dikey_stor', row.options) };
        case 'zebra':
          return { ...mechanical, type: 'zebra', options: parseProductOptions('zebra', row.options) };
        case 'jaluzi':
          return { ...mechanical, type: 'jaluzi', options: parseProductOptions('jaluzi', row.options) };
        case 'plise':
          return { ...mechanical, type: 'plise', options: parseProductOptions('plise', row.options) };
        case 'katlama':
          return { ...mechanical, type: 'katlama', options: parseProductOptions('katlama', row.options) };
        default:
          return { ...mechanical, type: 'tul_stor', options: parseProductOptions('tul_stor', row.options) } satisfies MechanicalLayer;
      }
    }
  }
}

export function rowToWindow(
  row: WindowRow,
  widthSegments: WidthSegment[],
  productLayers: ProductLayer[],
): Window {
  return {
    id: row.id,
    sortIndex: row.sort_index,
    widthSegments,
    leftHeight: row.left_height,
    rightHeight: row.right_height,
    productLayers,
    canvasPosition: { x: row.canvas_x, y: row.canvas_y },
    note: row.note,
  };
}

export function rowToRoom(row: RoomRow, windows: Window[]): Room {
  return { id: row.id, sortIndex: row.sort_index, name: row.name, windows };
}

export function rowToItem(row: OrderItemRow, price?: OrderItemPriceRow): OrderItem {
  return { id: row.id, name: row.name, quantity: row.quantity, unit: row.unit, unitPrice: price?.unit_price ?? null, supplyStatus: readStatus(row.supply_status), supplyOrderedAt: row.supply_ordered_at ?? null };
}

export function rowToPayment(row: OrderPaymentRow): OrderPayment {
  return { id: row.id, paidOn: row.paid_on, amount: row.amount, method: normalizePaymentMethod(row.method) };
}

/** Bozuk JSON (olmamalı) sessizce düşmez: `null` döner, çağıran uyarır. */
export function rowToOrderContract(row: OrderContractRow): OrderContract | null {
  const snapshot = parseContractSnapshot(row.snapshot);
  if (snapshot === null) return null;
  const customerSignature = row.customer_signature === null ? null : parseSignature(row.customer_signature);
  const sellerSignature = row.seller_signature === null ? null : parseSignature(row.seller_signature);
  return {
    snapshot,
    customerSignature,
    customerSignedAt: customerSignature === null ? null : row.customer_signed_at,
    sellerSignature,
    sellerSignedAt: sellerSignature === null ? null : row.seller_signed_at,
    customerNationalId: row.customer_national_id,
    reopenedAt: row.reopened_at,
  };
}

export function rowToOrder(
  row: OrderRow,
  price: OrderPriceRow | undefined,
  rooms: Room[],
  items: OrderItem[],
  contract: OrderContract | null,
  payments: OrderPayment[] = [],
): Order {
  return {
    id: row.id,
    customerId: row.customer_id,
    number: row.number,
    status: row.status,
    orderDate: row.order_date,
    deliveryDate: row.delivery_date,
    modelNo: row.model_no,
    note: row.note,
    archivedAt: row.archived_at,
    discount: price?.discount ?? null,
    discountPercent: price?.discount_percent ?? null,
    discountDivisor: price?.discount_divisor ?? null,
    deposit: price?.deposit ?? null,
    depositMethod: normalizePaymentMethod(price?.deposit_method ?? null),
    payments,
    lockedAt: row.locked_at,
    discountIncludesItems: price?.discount_includes_items === 1,
    paymentTerms: row.payment_terms,
    cancelledAt: row.cancelled_at,
    installationOn: row.installation_on,
    installationTime: row.installation_time?.slice(0, 5) ?? null,
    completedAt: row.completed_at,
    completionKind: row.completion_kind,
    onHoldAt: row.on_hold_at,
    onHoldNote: row.on_hold_note,
    depositOn: row.deposit_on,
    contract,
    items,
    rooms,
  };
}
