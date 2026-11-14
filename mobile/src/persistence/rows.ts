import type { CatalogCategory, Fabric, PleatType, ProductVariant, ShopSettings } from '../domain/catalog';
import { parseContractSnapshot, type OrderContract } from '../domain/contract';
import type { ContractClause } from '../domain/contractClause';
import { isSupplyStatus, type SupplyStatus } from '../domain/supplyStatus';
import { parseSignature, type Signature } from '../domain/signature';
import { SHOP_SETTINGS_ID } from '../domain/catalog';
import type { Customer } from '../domain/customer';
import { normalizePaymentMethod, type Order, type OrderItem, type OrderPayment, type OrderStatus } from '../domain/order';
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
  | 'fabrics'
  | 'pleat_types'
  | 'product_variants'
  | 'contract_clauses'
  | 'shop_settings';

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
  discount: number | null;
  discount_percent: number | null;
  discount_divisor: number | null;
  deposit: number | null;
  deposit_method: string | null;
  locked_at: string | null;
  discount_includes_items: 0 | 1;
  payment_terms: string | null;
}

export interface OrderItemRow {
  id: string;
  order_id: string;
  sort_index: number;
  name: string;
  quantity: number | null;
  unit: FabricUnit;
  unit_price: number | null;
  supply_status: SupplyStatus;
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
  sort_index: number;
  kind: SegmentKind;
  width: number | null;
  note: string | null;
}

export interface ProductLayerRow {
  id: string;
  window_id: string;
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
  unit_price: number | null;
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
}

/** Katmanın ek kalemi (v15, L6). `layer_id` katmana bağlar; sıra `sort_index`. */
export interface LayerAddonRow {
  id: string;
  layer_id: string;
  sort_index: number;
  name: string;
  unit: QuantityUnit;
  quantity: number | null;
  unit_price: number | null;
  source: LayerAddon['source'];
  supply_status: SupplyStatus;
}

/**
 * Rustiğe atanmış perde (v12, H2). `id` = atanan tül/fonun kimliği: bir perde en çok
 * bir rustikte olduğundan doğal anahtar bu (tek `id` sütunlu diff/upsert düzeni korunur).
 */
export interface RustikAttachmentRow {
  id: string;
  rustik_layer_id: string;
}

export interface FabricRow {
  id: string;
  category: CatalogCategory;
  brand: string;
  model: string;
  color: string | null;
  unit: FabricUnit;
  unit_price: number | null;
  price_updated_at: string | null;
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
  unit_price: number | null;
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
  fabrics: FabricRow;
  pleat_types: PleatTypeRow;
  product_variants: ProductVariantRow;
  contract_clauses: ContractClauseRow;
  shop_settings: ShopSettingsRow;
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
    'discount',
    'discount_percent',
    'discount_divisor',
    'deposit',
    'deposit_method',
    'locked_at',
    'discount_includes_items',
    'payment_terms',
  ],
  order_items: ['id', 'order_id', 'sort_index', 'name', 'quantity', 'unit', 'unit_price', 'supply_status'],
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
  windows: ['id', 'room_id', 'sort_index', 'left_height', 'right_height', 'canvas_x', 'canvas_y', 'note'],
  width_segments: ['id', 'window_id', 'sort_index', 'kind', 'width', 'note'],
  product_layers: [
    'id',
    'window_id',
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
    'unit_price',
    'chain_side',
    'included',
    'quantity_unit',
    'options',
    'pair_id',
    'pair_part',
    'supply_status',
  ],
  rustik_attachments: ['id', 'rustik_layer_id'],
  layer_addons: ['id', 'layer_id', 'sort_index', 'name', 'unit', 'quantity', 'unit_price', 'source', 'supply_status'],
  fabrics: [
    'id',
    'category',
    'brand',
    'model',
    'color',
    'unit',
    'unit_price',
    'price_updated_at',
    'last_used_at',
    'created_at',
    'archived_at',
  ],
  pleat_types: ['id', 'sort_index', 'name', 'ratio', 'archived_at'],
  product_variants: ['id', 'product_type', 'sort_index', 'name', 'unit', 'unit_price', 'option_key', 'archived_at'],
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
};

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
    discount: order.discount,
    discount_percent: order.discountPercent,
    discount_divisor: order.discountDivisor,
    deposit: order.deposit,
    deposit_method: order.depositMethod,
    locked_at: order.lockedAt,
    discount_includes_items: order.discountIncludesItems ? (1 as const) : (0 as const),
    payment_terms: order.paymentTerms,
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
    unit_price: item.unitPrice,
    supply_status: item.supplyStatus,
  };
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

export function windowToRow(win: Window, roomId: string): WindowRow {
  return {
    id: win.id,
    room_id: roomId,
    sort_index: win.sortIndex,
    left_height: win.leftHeight,
    right_height: win.rightHeight,
    canvas_x: win.canvasPosition.x,
    canvas_y: win.canvasPosition.y,
    note: win.note,
  };
}

export function segmentToRow(segment: WidthSegment, windowId: string): WidthSegmentRow {
  return {
    id: segment.id,
    window_id: windowId,
    sort_index: segment.sortIndex,
    kind: segment.kind,
    width: segment.width,
    note: segment.note,
  };
}

/** Rustiğin her atanan perdesi için bir satır (v12); rustik olmayan katman satır üretmez. */
export function rustikAttachmentRows(layer: ProductLayer): TableRowEntry[] {
  if (layer.type !== 'rustik') return [];
  return layer.attachedLayerIds.map(
    (id): TableRowEntry => ({ table: 'rustik_attachments', id, row: { id, rustik_layer_id: layer.id } })
  );
}

/** Katmanın her ek kalemi için bir satır (v15, L6); `sort_index` kalemin dizideki yeri. */
export function layerAddonRows(layer: ProductLayer): TableRowEntry[] {
  return layer.addons.map(
    (addon, index): TableRowEntry => ({
      table: 'layer_addons',
      id: addon.id,
      row: {
        id: addon.id,
        layer_id: layer.id,
        sort_index: index,
        name: addon.name,
        unit: addon.unit,
        quantity: addon.quantity,
        unit_price: addon.unitPrice,
        source: addon.source,
        supply_status: addon.supplyStatus,
      },
    })
  );
}

/** `sortIndex` domain'de yok: `productLayers` dizisindeki indeks (§3a). */
export function layerToRow(layer: ProductLayer, windowId: string, sortIndex: number): ProductLayerRow {
  const base = {
    id: layer.id,
    window_id: windowId,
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
    unit_price: layer.pricing.unitPrice,
    included: layer.included ? (1 as const) : (0 as const),
    supply_status: layer.supplyStatus,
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

export function fabricToRow(fabric: Fabric): FabricRow {
  return {
    id: fabric.id,
    category: fabric.category,
    brand: fabric.brand,
    model: fabric.model,
    color: fabric.color,
    unit: fabric.unit,
    unit_price: fabric.unitPrice,
    price_updated_at: fabric.priceUpdatedAt,
    last_used_at: fabric.lastUsedAt,
    created_at: fabric.createdAt,
    archived_at: fabric.archivedAt,
  };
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
    unit_price: variant.unitPrice,
    option_key: variant.optionKey,
    archived_at: variant.archivedAt,
  };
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
    into.push({ table: 'windows', id: win.id, row: windowToRow(win, room.id) });
    for (const segment of win.widthSegments) {
      into.push({ table: 'width_segments', id: segment.id, row: segmentToRow(segment, win.id) });
    }
    win.productLayers.forEach((layer, index) => {
      into.push({ table: 'product_layers', id: layer.id, row: layerToRow(layer, win.id, index) });
    });
    // Atamalar ve ek kalemler bütün katman satırlarından sonra (FK); `diff` zaten tablo sırasıyla yazar.
    for (const layer of win.productLayers) into.push(...rustikAttachmentRows(layer), ...layerAddonRows(layer));
  }
}

/** Siparişin kendisi + bütün torunları. */
export function flattenOrder(order: Order, into: TableRowEntry[]): void {
  into.push({ table: 'orders', id: order.id, row: orderToRow(order) });
  order.items.forEach((item, index) => {
    into.push({ table: 'order_items', id: item.id, row: itemToRow(item, order.id, index) });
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

export function rowToFabric(row: FabricRow): Fabric {
  return {
    id: row.id,
    category: row.category,
    brand: row.brand,
    model: row.model,
    color: row.color,
    unit: row.unit,
    unitPrice: row.unit_price,
    priceUpdatedAt: row.price_updated_at,
    lastUsedAt: row.last_used_at,
    createdAt: row.created_at,
    archivedAt: row.archived_at,
  };
}

export function rowToPleatType(row: PleatTypeRow): PleatType {
  return { id: row.id, sortIndex: row.sort_index, name: row.name, ratio: row.ratio, archivedAt: row.archived_at };
}

export function rowToProductVariant(row: ProductVariantRow): ProductVariant {
  return {
    id: row.id,
    productType: row.product_type,
    sortIndex: row.sort_index,
    name: row.name,
    unit: row.unit,
    unitPrice: row.unit_price,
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

export function rowToAddon(row: LayerAddonRow): LayerAddon {
  return {
    id: row.id,
    name: row.name,
    unit: row.unit,
    quantity: row.quantity,
    unitPrice: row.unit_price,
    source: row.source,
    supplyStatus: readStatus(row.supply_status),
  };
}

export function rowToLayer(
  row: ProductLayerRow,
  attachedLayerIds: readonly string[] = [],
  addons: readonly LayerAddon[] = []
): ProductLayer {
  const included = row.included === 1;
  const pricing: Pricing = {
    fabricId: row.fabric_id,
    variantId: row.variant_id,
    pleatTypeId: row.pleat_type_id,
    quantity: row.quantity,
    quantityManual: row.quantity_manual === 1,
    unitPrice: row.unit_price,
    // Varsayılan birimde alan eklenmez (Revize R): eski kayıtlar aynen kalır.
    ...(row.quantity_unit === null ? {} : { unit: row.quantity_unit }),
  };
  const common = { id: row.id, pricing, note: row.note, included, supplyStatus: readStatus(row.supply_status), addons: [...addons] };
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

export function rowToItem(row: OrderItemRow): OrderItem {
  return { id: row.id, name: row.name, quantity: row.quantity, unit: row.unit, unitPrice: row.unit_price, supplyStatus: readStatus(row.supply_status) };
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
    discount: row.discount,
    discountPercent: row.discount_percent,
    discountDivisor: row.discount_divisor,
    deposit: row.deposit,
    depositMethod: normalizePaymentMethod(row.deposit_method),
    payments,
    lockedAt: row.locked_at,
    discountIncludesItems: row.discount_includes_items === 1,
    paymentTerms: row.payment_terms,
    contract,
    items,
    rooms,
  };
}
