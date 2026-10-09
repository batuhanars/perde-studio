import type { Customer } from '../domain/customer';
import type { Order, OrderStatus } from '../domain/order';
import type {
  CurtainSide,
  FonLayer,
  MechanicalLayer,
  MechanicalProductType,
  ProductLayer,
  ProductType,
  Room,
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

export type TableName = 'customers' | 'orders' | 'rooms' | 'windows' | 'width_segments' | 'product_layers';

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
  has_rustik: 0 | 1 | null;
  segment_id: string | null;
  width: number | null;
  height: number | null;
  note: string | null;
}

/** Tablo adından satır tipine. */
export interface TableRowMap {
  customers: CustomerRow;
  orders: OrderRow;
  rooms: RoomRow;
  windows: WindowRow;
  width_segments: WidthSegmentRow;
  product_layers: ProductLayerRow;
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
    'has_rustik',
    'segment_id',
    'width',
    'height',
    'note',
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

/** `sortIndex` domain'de yok: `productLayers` dizisindeki indeks (§3a). */
export function layerToRow(layer: ProductLayer, windowId: string, sortIndex: number): ProductLayerRow {
  const base = {
    id: layer.id,
    window_id: windowId,
    sort_index: sortIndex,
    type: layer.type,
    width: layer.width,
    height: layer.height,
    note: layer.note,
  };
  switch (layer.type) {
    case 'tul':
      return { ...base, side: null, has_rustik: null, segment_id: null };
    case 'fon':
      return { ...base, side: layer.side, has_rustik: layer.hasRustik ? 1 : 0, segment_id: null };
    default:
      return { ...base, side: null, has_rustik: null, segment_id: layer.segmentId };
  }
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
  }
}

/** Siparişin kendisi + bütün torunları. */
export function flattenOrder(order: Order, into: TableRowEntry[]): void {
  into.push({ table: 'orders', id: order.id, row: orderToRow(order) });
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

export function rowToLayer(row: ProductLayerRow): ProductLayer {
  switch (row.type) {
    case 'tul': {
      const layer: TulLayer = { id: row.id, type: 'tul', width: row.width, height: row.height, note: row.note };
      return layer;
    }
    case 'fon': {
      // CHECK (type = 'fon') = (side IS NOT NULL): fonda `side` her zaman dolu.
      const layer: FonLayer = {
        id: row.id,
        type: 'fon',
        side: row.side as CurtainSide,
        width: row.width,
        height: row.height,
        hasRustik: row.has_rustik !== 0,
        note: row.note,
      };
      return layer;
    }
    default: {
      const layer: MechanicalLayer = {
        id: row.id,
        type: row.type as MechanicalProductType,
        width: row.width,
        height: row.height,
        note: row.note,
        segmentId: row.segment_id,
      };
      return layer;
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

export function rowToOrder(row: OrderRow, rooms: Room[]): Order {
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
    rooms,
  };
}
