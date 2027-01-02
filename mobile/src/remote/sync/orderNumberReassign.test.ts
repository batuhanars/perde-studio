import { useCustomerStore } from '../../store/customerStore';
import { useMeasurementStore } from '../../store/measurementStore';
import { CURRENT_SCHEMA_VERSION, migrate } from '../../persistence/migrations';
import { reloadFromDb, resetPersistenceForTests, startPersistence } from '../../persistence/startPersistence';
import { openNodeDb } from '../../persistence/testing/nodeDb';
import type { Db } from '@shared/persistence/db';
import type { CloudRow, CloudTable, PulledPayload } from '@shared/sync/mapping';
import { runTurn, type EngineDeps, type PushPayload, type PushResponse, type SyncCacheState, type SyncTransport } from './engine';

// Web D2 §2b/§5.3: sunucu yeni siparişin numarasını değiştirir (tablet #N, sunucu #M). Tablet kodu değişmeden
// yeni numarayı çekmeyle alır: çekme yankıyı atlamaz, içerik karşılaştırır (applyPulledRows).

jest.mock('../../persistence/expoDb', () => ({ openAppDb: () => { throw new Error('testte kullanılmaz'); } }));

const ms = () => useMeasurementStore.getState();
const cs = () => useCustomerStore.getState();
const SERVER_NUMBER = 7;

/** Sunucu benzetimi: yeni siparişin numarasını SERVER_NUMBER yapar (D2 §2b), var olan siparişte bulutta duranı korur. */
function renumberingServer() {
  const rows = new Map<string, { table: string; row: CloudRow; v: number }>();
  let clock = 0;
  const pushedNumbers: number[] = [];
  const transport: SyncTransport = {
    async push(payload: PushPayload): Promise<PushResponse> {
      const accepted: PushResponse['accepted'] = [];
      for (const [table, list] of Object.entries(payload.tables)) {
        for (const incoming of list ?? []) {
          const key = `${table}:${incoming.id as string}`;
          let row = { ...incoming };
          if (table === 'orders') {
            pushedNumbers.push(incoming.number as number);
            const existing = rows.get(key);
            row = { ...row, number: existing !== undefined ? existing.row.number : SERVER_NUMBER };
          }
          clock += 1;
          rows.set(key, { table, row, v: clock });
          accepted.push({ table, id: incoming.id as string, row_version: clock });
        }
      }
      return { accepted, rejected: [] };
    },
    async pull(cursor: string | null): Promise<PulledPayload> {
      const after = cursor === null ? -1 : Number(cursor);
      const tables: Partial<Record<CloudTable, CloudRow[]>> = {};
      for (const entry of rows.values()) {
        if (entry.v <= after) continue;
        ((tables as Record<string, CloudRow[]>)[entry.table] ??= []).push({ ...entry.row, company_id: 'c', row_version: entry.v });
      }
      return { cursor: String(clock), company_settings: null, tables };
    },
  };
  return { transport, pushedNumbers };
}

function memoryCache() {
  let state: SyncCacheState = { cursor: '0', cursorSchema: CURRENT_SCHEMA_VERSION, lastSuccessAt: null, initialSyncDone: true, rejections: [], conflicts: [] };
  return { read: () => state, write: (patch: Partial<SyncCacheState>) => { state = { ...state, ...patch }; } };
}

let db: Db;

beforeEach(() => {
  resetPersistenceForTests();
  useCustomerStore.setState({ customers: [] });
  useMeasurementStore.setState({ orders: [], orderNumberFloor: 0, selectedOrderId: null, rooms: [], selectedRoomId: null, selectedWindowId: null, historyByRoom: {} });
  db = openNodeDb();
  migrate(db);
  startPersistence({ openDb: () => db });
});
afterEach(() => {
  resetPersistenceForTests();
  db.close();
});

describe('sunucu yeni siparişin numarasını değiştirir (D2 §5.3)', () => {
  it('tablet #1 gönderir, sunucu #7 kabul eder: çekmede store #7, floor >= 7, sonraki sipariş 8, var olan sipariş #7 ile gider', async () => {
    const customerId = cs().addCustomer({ name: 'Ali', phone: '0500 000 00 00', address: 'x' }) as string;
    const orderId = ms().createOrder(customerId);
    expect(ms().orders[0].number).toBe(1);

    const server = renumberingServer();
    const deps: EngineDeps = {
      db,
      transport: server.transport,
      cache: memoryCache(),
      reload: (changed) => reloadFromDb({ changedOrderIds: changed }),
      now: () => '2026-12-18T10:00:00.000Z',
    };

    expect(await runTurn(deps)).toEqual({ kind: 'done' });
    expect(server.pushedNumbers).toEqual([1]);
    expect(ms().orders.find((order) => order.id === orderId)?.number).toBe(SERVER_NUMBER);
    expect(ms().orderNumberFloor).toBeGreaterThanOrEqual(SERVER_NUMBER);

    const next = ms().createOrder(customerId);
    expect(ms().orders.find((order) => order.id === next)?.number).toBeGreaterThan(SERVER_NUMBER);

    // var olan sipariş sonraki push'ta artık #7 ile gider
    ms().setOrderNote(orderId, 'degisti');
    server.pushedNumbers.length = 0;
    await runTurn(deps);
    expect(server.pushedNumbers).toContain(SERVER_NUMBER);
    expect(server.pushedNumbers).not.toContain(1);
    expect(ms().orders.find((order) => order.id === orderId)?.number).toBe(SERVER_NUMBER);
  });
});
