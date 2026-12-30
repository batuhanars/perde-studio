import { defaultShopSettings } from '@shared/domain/catalog';
import { emptyPricing } from '@shared/domain/product';
import type { ProductLayer } from '@shared/domain/types';
import { buildState, type LiveRows } from '@shared/persistence/buildState';
import { loadAll } from './loadAll';
import { migrate } from './migrations';
import { createPersister } from './persister';
import { TABLE_COLUMNS, TABLES_PARENT_FIRST, type TableName } from '@shared/persistence/rows';
import { openNodeDb } from './testing/nodeDb';

const T0 = '2026-10-09T10:00:00.000Z';
const CATALOG = { brands: [], fabrics: [], pleatTypes: [], productVariants: [], contractClauses: [], settings: defaultShopSettings() };

function fon(id: string, side: 'left' | 'right'): ProductLayer {
  return { id, type: 'fon', segmentId: null, included: true, supplyStatus: 'not_ordered' as const, supplyOrderedAt: null, addons: [], options: { color: null, gather: false, border: null, fringe: null, pompom: null }, pricing: emptyPricing(), side, width: 180, height: 255, note: null };
}

describe('buildState', () => {
  it('loadAll çıktısıyla elle verilen satırlardan kurulan çıktı eşittir', () => {
    const db = openNodeDb();
    migrate(db);
    const rustik: ProductLayer = { id: 'p3', type: 'rustik', included: true, supplyStatus: 'not_ordered' as const, supplyOrderedAt: null, addons: [], attachedLayerIds: ['p2', 'p1'], pricing: { ...emptyPricing(), unit: 'mt' }, width: 364, note: null };
    const state = {
      ...CATALOG,
      customers: [{ id: 'c1', name: 'Ayşe', phone: null, address: null, createdAt: T0, archivedAt: null }],
      orders: [
        {
          id: 'o1', customerId: 'c1', number: 1, status: 'measuring' as const, orderDate: T0, deliveryDate: null, modelNo: null, note: null,
          archivedAt: null, discount: null, discountPercent: null, discountDivisor: null, discountIncludesItems: false, paymentTerms: null,
          deposit: null, depositMethod: null, payments: [], lockedAt: null, cancelledAt: null, installationOn: null, installationTime: null, completedAt: null, completionKind: null, onHoldAt: null, onHoldNote: null, depositOn: null, contract: null, items: [],
          rooms: [{
            id: 'r1', sortIndex: 0, name: 'Salon',
            windows: [{
              id: 'w1', sortIndex: 0,
              widthSegments: [{ id: 'w1-s0', sortIndex: 0, kind: 'glass' as const, width: 90, note: null }],
              leftHeight: 210, rightHeight: null, productLayers: [fon('p1', 'left'), fon('p2', 'right'), rustik],
              canvasPosition: { x: 0.5, y: 0.5 }, note: null,
            }],
          }],
        },
      ],
    };
    expect(createPersister(db, { customers: [], orders: [], ...CATALOG }, () => T0).flush(state)).toEqual({ status: 'written' });

    // Satırları test kendisi okur (sort_index varsa ona, yoksa ekleniş sırasına göre).
    const rows = Object.fromEntries(
      TABLES_PARENT_FIRST.map((table: TableName) => {
        const columns = TABLE_COLUMNS[table] as readonly string[];
        const order = columns.includes('sort_index') ? 'sort_index, rowid' : 'rowid';
        return [table, db.all(`SELECT ${columns.join(', ')} FROM ${table} WHERE deleted = 0 ORDER BY ${order}`)];
      }),
    ) as unknown as LiveRows;

    expect(buildState(rows)).toEqual(loadAll(db));
    expect(buildState(rows).orders[0].rooms[0].windows[0].productLayers).toHaveLength(3);
  });
});
