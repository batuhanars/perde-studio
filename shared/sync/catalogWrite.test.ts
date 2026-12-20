import type { Fabric } from '../domain/catalog';
import { archiveFabricAt, createFabric, editFabric } from '../domain/catalogWrite';
import { fabricWriteEntries } from './catalogWrite';
import { buildPushPayloadFromRows } from './pushPayload';

const AT = '2026-12-20T10:00:00.000Z';
const LATER = '2026-12-21T10:00:00.000Z';

function base(): Fabric {
  const result = createFabric({ category: 'fabric', brand: 'Taç', model: 'Gold', color: 'V2', unit: 'mt', unitPrice: 670 }, [], AT, 'f1');
  if (!result.ok) throw new Error('kurulum');
  return result.fabric;
}

function payloadOf(entries: ReturnType<typeof fabricWriteEntries>) {
  const built = buildPushPayloadFromRows(entries);
  if (!built.ok) throw new Error(built.detail);
  return built.payload.tables;
}

describe('fabricWriteEntries', () => {
  it('yeni kayıt fabrics + fabric_prices tam satır üretir', () => {
    const tables = payloadOf(fabricWriteEntries(base()));
    expect(tables.fabrics).toHaveLength(1);
    expect(tables.fabrics?.[0]).toMatchObject({ id: 'f1', brand: 'Taç', model: 'Gold', color: 'V2', unit: 'mt', category: 'fabric', archived_at: null });
    expect(tables.fabric_prices?.[0]).toMatchObject({ id: 'f1', unit_price: 670, price_updated_at: AT });
  });

  it('fiyat düzenlemesi yalnız fabric_prices değişen sütunlarını yazar', () => {
    const before = base();
    const edited = editFabric(before, { category: 'fabric', brand: 'Taç', model: 'Gold', color: 'V2', unit: 'mt', unitPrice: 700 }, [before], LATER);
    if (!edited.ok) throw new Error('kurulum');
    const tables = payloadOf(fabricWriteEntries(edited.fabric, before));
    expect(tables.fabrics).toBeUndefined();
    expect(tables.fabric_prices).toEqual([{ id: 'f1', unit_price: 700, price_updated_at: LATER }]);
  });

  it('kaldırma yalnız archived_at yazar, deleted yazmaz', () => {
    const before = base();
    const tables = payloadOf(fabricWriteEntries(archiveFabricAt(before, LATER), before));
    expect(tables.fabrics).toEqual([{ id: 'f1', archived_at: LATER }]);
    expect(tables.fabric_prices).toBeUndefined();
    expect(JSON.stringify(tables)).not.toContain('deleted');
  });
});
