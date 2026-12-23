import { filterSupply, type SupplyFilter } from './supplyFilter';
import type { SupplyTracking, SupplyTrackingRow } from './supplyTracking';

const row = (key: string, extra: Partial<SupplyTrackingRow>): SupplyTrackingRow => ({
  key, target: { kind: 'layer', layerId: key }, orderId: 'o', orderNumber: 24, customerId: 'c', customerName: 'Işıl Çelik',
  place: null, type: 'Tül', model: 'Tül 101', color: 'Krem', size: '—', quantity: '1 mt', status: 'ordered',
  deliveryDate: null, waitingDays: null, waitingLabel: null, delivery: null, ...extra,
});
const tracking: SupplyTracking = {
  total: 3, openUnorderedCount: 0, counts: { not_ordered: 0, ordered: 2, in_production: 1 },
  groups: [
    { key: 'a', kind: 'brand', brand: null, name: 'A', rows: [row('1', {}), row('2', { status: 'in_production', delivery: { kind: 'overdue', label: 'Teslim günü geçti' } })] },
    { key: 'b', kind: 'brand', brand: null, name: 'B', rows: [row('3', { customerName: 'Ali', orderNumber: 7, model: null, color: null })] },
  ],
};
const filter = (extra: Partial<SupplyFilter>) => filterSupply(tracking, { status: null, group: null, query: '', urgentOnly: false, ...extra });
const keys = (result: ReturnType<typeof filter>) => result.groups.flatMap((group) => group.rows.map((entry) => entry.key));

describe('filterSupply', () => {
  it('arama Türkçe harf duyarsız; müşteri, iş no, model, renk', () => {
    expect(keys(filter({ query: 'isil celik' }))).toEqual(['1', '2']);
    expect(keys(filter({ query: '#7' }))).toEqual(['3']);
    expect(keys(filter({ query: 'krem' }))).toEqual(['1', '2']);
  });

  it('durum, marka, teslim anahtarı; çip sayıları durum süzgecinden bağımsız; boş grup düşer', () => {
    const result = filter({ status: 'in_production' });
    expect(keys(result)).toEqual(['2']);
    expect(result.groups.map((group) => group.key)).toEqual(['a']);
    expect(result.counts).toEqual({ not_ordered: 0, ordered: 2, in_production: 1 });
    expect(result.countAll).toBe(3);
    expect(keys(filter({ group: 'b' }))).toEqual(['3']);
    expect(keys(filter({ urgentOnly: true }))).toEqual(['2']);
  });
});
