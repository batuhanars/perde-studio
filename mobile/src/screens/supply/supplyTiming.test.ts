import { filterSupply } from '@shared/domain/supplyFilter';
import { planSupplyMarks } from '@shared/domain/supplyMarking';
import { supplyTracking } from '@shared/domain/supplyTracking';
import type { Order } from '@shared/domain/order';
import { applyRowOps } from '../../persistence/applyRowOps';
import { diffOrders } from '../../persistence/diff';
import { migrate } from '../../persistence/migrations';
import { openNodeDb } from '../../persistence/testing/nodeDb';
import { useMeasurementStore } from '../../store/measurementStore';

// URUN_TAKIBI §4: 36 pencereli 50 iş. Ölçüm Node'da; tablette süre daha yüksektir.

const ORDERS = 50;
const WINDOWS = 36;
const ms = () => useMeasurementStore.getState();

/** Bütün `id` alanlarına ek koyar (satırlar arası çakışma olmasın). */
function renamed<T>(value: T, suffix: string): T {
  if (Array.isArray(value)) return value.map((item) => renamed(item, suffix)) as T;
  if (value === null || typeof value !== 'object') return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [key, key === 'id' ? `${item as string}-${suffix}` : renamed(item, suffix)])
  ) as T;
}

function bigOrders(): Order[] {
  ms().createOrder('c1');
  ms().addRoom();
  ms().addWindow(412);
  const windowId = ms().rooms[0].windows[0].id;
  ms().addTul(windowId);
  ms().addGuneslik(windowId);
  const base = ms().orders[0];
  const room = base.rooms[0];
  return Array.from({ length: ORDERS }, (_, index) => ({
    ...renamed(base, `o${index}`),
    number: index + 1,
    lockedAt: '2026-12-20T09:00:00.000Z',
    rooms: [{ ...renamed(room, `o${index}`), windows: Array.from({ length: WINDOWS }, (__, w) => renamed(room.windows[0], `o${index}w${w}`)) }],
  }));
}

function timed<T>(label: string, run: () => T): T {
  const start = performance.now();
  const result = run();
  process.stdout.write(`UT3 ${label}: ${(performance.now() - start).toFixed(0)} ms\n`);
  return result;
}

it('50 iş × 36 pencere: liste hesabı, toplu işaretleme ve yazım', () => {
  const orders = bigOrders();
  const input = { orders, customers: [{ id: 'c1', name: 'Ayşe Yılmaz', archivedAt: null } as never], fabrics: [], pleatTypes: [], variants: [], brands: [], reminderDays: 3, today: '2026-12-23' };
  supplyTracking(input); // ısınma
  const tracking = timed('supplyTracking', () => supplyTracking(input));
  timed('filterSupply', () => filterSupply(tracking, { status: null, group: null, query: '', urgentOnly: false }));
  expect(tracking.total).toBe(ORDERS * WINDOWS * 2);

  useMeasurementStore.setState({ orders, selectedOrderId: null, rooms: [] });
  const selection = tracking.groups.flatMap((group) => group.rows);
  const marks = timed('planSupplyMarks (hepsi)', () => planSupplyMarks(orders, selection, 'ordered'));
  timed('markSupply (hepsi)', () => ms().markSupply(marks));
  const ops = timed('diffOrders', () => diffOrders(orders, ms().orders));

  const db = openNodeDb();
  migrate(db);
  db.run('INSERT INTO customers (id, name, created_at, updated_at) VALUES (?, ?, ?, ?)', ['c1', 'A', 'x', 'x']);
  applyRowOps(db, diffOrders([], orders), '2026-12-23T00:00:00.000Z');
  timed(`applyRowOps (${ops.length} satır)`, () => applyRowOps(db, ops, '2026-12-23T00:00:01.000Z'));
  expect(ops).toHaveLength(ORDERS * WINDOWS * 2);
});
