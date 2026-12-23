import { planSupplyMarks, planSupplyUndo } from '@shared/domain/supplyMarking';
import type { Order } from '@shared/domain/order';
import { applyRowOps } from '../persistence/applyRowOps';
import { diffOrders } from '../persistence/diff';
import { migrate } from '../persistence/migrations';
import { openNodeDb } from '../persistence/testing/nodeDb';
import { useEditHoldStore } from './editHoldStore';
import { useMeasurementStore } from './measurementStore';
import { setReadOnlyMode } from './writeGate';

// Ürün Takibi UT3: toplu işaretleme store eylemi ve sipariş tarihinin yerel davranışı.

const ms = () => useMeasurementStore.getState();
const byId = (id: string) => ms().orders.find((order) => order.id === id)!;
const DATE = '2026-12-20T09:00:00.000Z';

function newOrder(): string {
  const id = ms().createOrder('c1');
  ms().addRoom();
  ms().addWindow(412);
  ms().addTul(ms().rooms[0].windows[0].id);
  ms().addOrderItem(id, { name: 'Korniş', quantity: 2, unit: 'mt', unitPrice: 50 });
  return id;
}

const targets = (orderId: string) => [
  { orderId, target: { kind: 'item' as const, itemId: byId(orderId).items[0].id } },
];

let first: string;
let second: string;

beforeEach(() => {
  useEditHoldStore.setState({ holders: {} });
  useMeasurementStore.setState({ orders: [], orderNumberFloor: 0, selectedOrderId: null, rooms: [], selectedRoomId: null, selectedWindowId: null, historyByRoom: {} });
  first = newOrder();
  second = newOrder();
});

afterEach(() => setReadOnlyMode(false));

describe('markSupply', () => {
  it('birden çok işi TEK state değişikliğiyle yazar, geri alınır', () => {
    const listener = jest.fn();
    const unsubscribe = useMeasurementStore.subscribe(listener);
    const marks = planSupplyMarks(ms().orders, [...targets(first), ...targets(second)], 'ordered');
    const result = ms().markSupply(marks);
    unsubscribe();

    expect(listener).toHaveBeenCalledTimes(1);
    expect(result.written).toHaveLength(2);
    expect([first, second].map((id) => byId(id).items[0].supplyStatus)).toEqual(['ordered', 'ordered']);
    // Seçili işin odaları da yeni diziden türer.
    expect(ms().rooms).toBe(byId(second).rooms);

    ms().markSupply(planSupplyUndo(ms().orders, result.written));
    expect([first, second].map((id) => byId(id).items[0].supplyStatus)).toEqual(['not_ordered', 'not_ordered']);
  });

  it('tutuşu başkasında olan iş atlanır, ötekiler yazılır; kilitli iş yazılır', () => {
    ms().lockOrder(second, DATE);
    useEditHoldStore.setState({ holders: { [first]: { name: 'Ali', client: 'panel' } as never } });
    const result = ms().markSupply(planSupplyMarks(ms().orders, [...targets(first), ...targets(second)], 'in_shop'));

    expect(byId(first).items[0].supplyStatus).toBe('not_ordered');
    expect(byId(second).items[0].supplyStatus).toBe('in_shop');
    expect(result.written.map((mark) => mark.orderId)).toEqual([second]);
    expect(result.skipped).toEqual([expect.objectContaining({ orderId: first, held: true })]);
  });

  it('salt okunur hesapta hiçbir şey yazılmaz', () => {
    const marks = planSupplyMarks(ms().orders, targets(first), 'ordered');
    setReadOnlyMode(true);
    expect(ms().markSupply(marks)).toEqual({ written: [], skipped: [] });
    expect(byId(first).items[0].supplyStatus).toBe('not_ordered');
  });
});

describe('sipariş tarihi (yerel)', () => {
  const withDate = (order: Order): Order => ({ ...order, items: order.items.map((item) => ({ ...item, supplyStatus: 'ordered', supplyOrderedAt: DATE })) });

  it('not_ordered\'a dönen satırın tarihi bellekte ve veritabanında silinir; yeniden sipariş verilince boş kalır', () => {
    const db = openNodeDb();
    migrate(db);
    db.run('INSERT INTO customers (id, name, created_at, updated_at) VALUES (?, ?, ?, ?)', ['c1', 'A', DATE, DATE]);
    useMeasurementStore.setState({ orders: [withDate(byId(first))] });
    applyRowOps(db, diffOrders([], ms().orders), DATE);
    // Sunucu sütunu yerel upsert'te yazılmaz; çekilmiş gibi kur.
    db.run('UPDATE order_items SET supply_ordered_at = ?', [DATE]);
    const stored = () => db.all<{ supply_ordered_at: string | null }>('SELECT supply_ordered_at FROM order_items')[0].supply_ordered_at;
    const mark = (status: 'not_ordered' | 'ordered' | 'in_production') => {
      const before = ms().orders;
      ms().setSupplyStatus(first, { kind: 'item', itemId: byId(first).items[0].id }, status);
      applyRowOps(db, diffOrders(before, ms().orders), DATE);
    };

    mark('in_production'); // ileri durum: tarih kalır
    expect(byId(first).items[0].supplyOrderedAt).toBe(DATE);
    expect(stored()).toBe(DATE);

    mark('not_ordered');
    mark('ordered');
    expect(byId(first).items[0].supplyOrderedAt).toBeNull();
    expect(stored()).toBeNull();
  });
});
