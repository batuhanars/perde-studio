import type { Db } from './db';

/**
 * Yerelde `order_id` taşımayan tabloların bulut karşılığı için sipariş haritası (Senkron K4b-1, contract §4).
 * Zincir `window -> room -> order`; silinmiş satırlar da dahil (tombstone buluta gidecek). Tek sorgu.
 */
export interface OrderIdIndex {
  windows: Map<string, string>;
  width_segments: Map<string, string>;
  product_layers: Map<string, string>;
  layer_addons: Map<string, string>;
  rustik_attachments: Map<string, string>;
}

export function emptyOrderIdIndex(): OrderIdIndex {
  return {
    windows: new Map(),
    width_segments: new Map(),
    product_layers: new Map(),
    layer_addons: new Map(),
    rustik_attachments: new Map(),
  };
}

const INDEX_SQL = `
SELECT 'windows' AS kind, w.id AS id, r.order_id AS order_id
  FROM windows w JOIN rooms r ON r.id = w.room_id
UNION ALL
SELECT 'width_segments', s.id, r.order_id
  FROM width_segments s JOIN windows w ON w.id = s.window_id JOIN rooms r ON r.id = w.room_id
UNION ALL
SELECT 'product_layers', p.id, r.order_id
  FROM product_layers p JOIN windows w ON w.id = p.window_id JOIN rooms r ON r.id = w.room_id
UNION ALL
SELECT 'layer_addons', a.id, r.order_id
  FROM layer_addons a JOIN product_layers p ON p.id = a.layer_id JOIN windows w ON w.id = p.window_id JOIN rooms r ON r.id = w.room_id
UNION ALL
SELECT 'rustik_attachments', ra.id, r.order_id
  FROM rustik_attachments ra JOIN product_layers p ON p.id = ra.rustik_layer_id JOIN windows w ON w.id = p.window_id JOIN rooms r ON r.id = w.room_id
`;

export function loadOrderIdIndex(db: Db): OrderIdIndex {
  const index = emptyOrderIdIndex();
  for (const row of db.all<{ kind: keyof OrderIdIndex; id: string; order_id: string }>(INDEX_SQL)) {
    index[row.kind].set(row.id, row.order_id);
  }
  return index;
}
