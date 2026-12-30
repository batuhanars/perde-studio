import fs from 'node:fs';
import path from 'node:path';

import { orderMissingRows } from '@shared/domain/orderMissing';
import { hasJobContent } from '@shared/domain/jobPage';
import type { Db, SqlValue } from '@shared/persistence/db';

import { completeLegacyLocks } from './legacyLocks';
import { loadAll } from './loadAll';
import { migrate } from './migrations';
import { openNodeDb } from './testing/nodeDb';

// MT §8: sunucu (pgTAP) ile tablet aynı örnek listesini okur.

interface Line {
  qty: number | null;
  price: number | null;
  deleted?: boolean;
}
interface Layer extends Line {
  type: string;
  side?: string;
  wall?: number;
  w: number | null;
  h: number | null;
  included?: boolean;
  addons?: Line[];
}
interface Case {
  name: string;
  contract: boolean;
  expect: { sizes: number; prices: number; content: boolean; result: 'completed' | 'reopened' | 'approved' };
  rooms: {
    deleted?: boolean;
    windows: { deleted?: boolean; left: number | null; right: number | null; widths: (number | null)[]; layers: Layer[] }[];
  }[];
  items: Line[];
}

const NOW = '2027-01-05T10:00:00.000Z';
const sql = fs.readFileSync(path.resolve(__dirname, '../../../supabase/tests/installation_completion.test.sql'), 'utf8');
const CASES = JSON.parse(sql.split('$cases$')[1]) as Case[];

const insert = (db: Db, table: string, row: Record<string, SqlValue>): void => {
  const columns = Object.keys(row);
  db.run(
    `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`,
    columns.map((column) => row[column]),
  );
};

function seed(db: Db, item: Case, number: number): string {
  const orderId = `o${number}`;
  const base = { updated_at: NOW };
  insert(db, 'customers', { ...base, id: orderId, name: item.name, created_at: NOW });
  insert(db, 'orders', { ...base, id: orderId, customer_id: orderId, number, status: 'measuring', order_date: NOW, locked_at: NOW });
  if (item.contract) insert(db, 'order_contracts', { ...base, id: `ct${number}`, order_id: orderId, snapshot: '{}' });
  item.rooms.forEach((room, ri) => {
    const roomId = `${orderId}r${ri}`;
    insert(db, 'rooms', { ...base, id: roomId, order_id: orderId, sort_index: ri, name: 'Oda', deleted: room.deleted ? 1 : 0 });
    room.windows.forEach((win, wi) => {
      const windowId = `${roomId}w${wi}`;
      insert(db, 'windows', {
        ...base, id: windowId, order_id: orderId, room_id: roomId, sort_index: wi, canvas_x: 0, canvas_y: 0,
        left_height: win.left, right_height: win.right, deleted: win.deleted ? 1 : 0,
      });
      win.widths.forEach((width, si) =>
        insert(db, 'width_segments', { ...base, id: `${windowId}s${si}`, order_id: orderId, window_id: windowId, sort_index: si, kind: 'wall', width }),
      );
      win.layers.forEach((layer, li) => {
        const layerId = `${windowId}l${li}`;
        insert(db, 'product_layers', {
          ...base, id: layerId, order_id: orderId, window_id: windowId, sort_index: li, type: layer.type,
          side: layer.side ?? null, segment_id: layer.wall === undefined ? null : `${windowId}s${layer.wall}`,
          width: layer.w, height: layer.h, quantity: layer.qty,
          included: layer.included === false ? 0 : 1, deleted: layer.deleted ? 1 : 0,
        });
        insert(db, 'layer_prices', { ...base, id: layerId, order_id: orderId, unit_price: layer.price });
        (layer.addons ?? []).forEach((addon, ai) => {
          const id = `${layerId}a${ai}`;
          insert(db, 'layer_addons', {
            ...base, id, order_id: orderId, layer_id: layerId, sort_index: ai, name: 'Ek', unit: 'adet', source: 'manual',
            quantity: addon.qty, deleted: addon.deleted ? 1 : 0,
          });
          insert(db, 'addon_prices', { ...base, id, order_id: orderId, unit_price: addon.price });
        });
      });
    });
  });
  item.items.forEach((line, ii) => {
    const id = `${orderId}i${ii}`;
    insert(db, 'order_items', { ...base, id, order_id: orderId, sort_index: ii, name: 'Kalem', unit: 'adet', quantity: line.qty, deleted: line.deleted ? 1 : 0 });
    insert(db, 'order_item_prices', { ...base, id, order_id: orderId, unit_price: line.price });
  });
  return orderId;
}

describe('eski kilitli işler (MT §8)', () => {
  const db = openNodeDb();
  migrate(db);
  const ids = CASES.map((item, index) => seed(db, item, index + 1));
  const before = loadAll(db).orders;
  completeLegacyLocks(db);
  const after = loadAll(db).orders;

  it('örnek listesi okunur', () => {
    expect(CASES.length).toBeGreaterThan(20);
    expect(before).toHaveLength(CASES.length);
  });

  it.each(CASES.map((item, index) => [item.name, item, index] as const))('%s', (_name, item, index) => {
    const order = before.find((candidate) => candidate.id === ids[index])!;
    const rows = orderMissingRows(order);
    expect({
      sizes: rows.reduce((sum, row) => sum + row.sizes, 0),
      prices: rows.reduce((sum, row) => sum + row.prices, 0),
      content: hasJobContent(order),
    }).toEqual({ sizes: item.expect.sizes, prices: item.expect.prices, content: item.expect.content });

    const result = after.find((candidate) => candidate.id === ids[index])!;
    expect([result.lockedAt, result.completedAt, result.completionKind]).toEqual(
      {
        completed: [NOW, NOW, 'installed'],
        approved: [NOW, null, null],
        reopened: [null, null, null],
      }[item.expect.result],
    );
  });
});
