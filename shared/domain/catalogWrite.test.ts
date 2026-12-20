import { archiveFabricAt, createFabric, editFabric, type FabricInput } from './catalogWrite';
import type { Fabric } from './catalog';

const AT = '2026-12-20T10:00:00.000Z';
const LATER = '2026-12-21T10:00:00.000Z';

function input(overrides: Partial<FabricInput> = {}): FabricInput {
  return { category: 'fabric', brand: 'Taç', model: 'Gold', color: 'V2', unit: 'mt', unitPrice: 670, ...overrides };
}

function created(overrides: Partial<FabricInput> = {}, existing: Fabric[] = [], id = 'f1'): Fabric {
  const result = createFabric(input(overrides), existing, AT, id);
  if (!result.ok) throw new Error(`beklenmedik red: ${result.reason}`);
  return result.fabric;
}

describe('createFabric', () => {
  test('kırpar, rengi boşsa null yapar ve fiyat varsa tarih damgalar', () => {
    const fabric = created({ brand: '  Taç ', model: ' Gold  ', color: '   ' });
    expect(fabric).toMatchObject({ id: 'f1', brand: 'Taç', model: 'Gold', color: null, unitPrice: 670, priceUpdatedAt: AT, createdAt: AT, lastUsedAt: null, archivedAt: null });
  });

  test('fiyat girilmediyse tarih null', () => {
    const fabric = created({ unitPrice: null });
    expect(fabric.unitPrice).toBeNull();
    expect(fabric.priceUpdatedAt).toBeNull();
  });

  test('boş marka ya da model reddedilir', () => {
    expect(createFabric(input({ brand: '  ' }), [], AT, 'x')).toEqual({ ok: false, reason: 'empty' });
    expect(createFabric(input({ model: '' }), [], AT, 'x')).toEqual({ ok: false, reason: 'empty' });
  });

  test('aynı grup + marka + model + renk + birim reddedilir (büyük/küçük harf duyarsız)', () => {
    const existing = [created()];
    expect(createFabric(input({ brand: 'TAÇ', model: 'gold' }), existing, AT, 'x')).toEqual({ ok: false, reason: 'duplicate' });
  });

  test('farklı birim ya da arşivli kayıt mükerrer sayılmaz', () => {
    const existing = [created()];
    expect(createFabric(input({ unit: 'm2' }), existing, AT, 'x').ok).toBe(true);
    const archived = [{ ...created(), archivedAt: AT }];
    expect(createFabric(input(), archived, AT, 'x').ok).toBe(true);
  });
});

describe('editFabric', () => {
  test('kaydın kendisi mükerrer sayılmaz, diğer kayıtla çakışma reddedilir', () => {
    const a = created({}, [], 'a');
    const b = created({ model: 'Silver' }, [a], 'b');
    expect(editFabric(a, input({ unitPrice: 700 }), [a, b], LATER).ok).toBe(true);
    expect(editFabric(b, input(), [a, b], LATER)).toEqual({ ok: false, reason: 'duplicate' });
  });

  test('fiyat aynıysa tarih korunur', () => {
    const a = created();
    const result = editFabric(a, input({ color: 'V3' }), [a], LATER);
    expect(result.ok && result.fabric.priceUpdatedAt).toBe(AT);
    expect(result.ok && result.fabric.color).toBe('V3');
  });

  test('fiyat değiştiyse tarih güncellenir; fiyat silinirse de güncellenir', () => {
    const a = created();
    const changed = editFabric(a, input({ unitPrice: 800 }), [a], LATER);
    expect(changed.ok && changed.fabric.priceUpdatedAt).toBe(LATER);
    const cleared = editFabric(a, input({ unitPrice: null }), [a], LATER);
    expect(cleared.ok && cleared.fabric.unitPrice).toBeNull();
    expect(cleared.ok && cleared.fabric.priceUpdatedAt).toBe(LATER);
  });

  test('son kullanım, oluşturma ve arşiv alanlarını korur; boş marka reddedilir', () => {
    const a = { ...created(), lastUsedAt: AT };
    const result = editFabric(a, input({ brand: 'Yeni' }), [a], LATER);
    expect(result.ok && result.fabric).toMatchObject({ lastUsedAt: AT, createdAt: AT, archivedAt: null, brand: 'Yeni' });
    expect(editFabric(a, input({ brand: ' ' }), [a], LATER)).toEqual({ ok: false, reason: 'empty' });
  });
});

describe('archiveFabricAt', () => {
  test('arşivler, zaten arşivliyse damgayı değiştirmez', () => {
    const a = created();
    const archived = archiveFabricAt(a, LATER);
    expect(archived.archivedAt).toBe(LATER);
    expect(archiveFabricAt(archived, '2027-01-01T00:00:00.000Z')).toBe(archived);
    expect(a.archivedAt).toBeNull();
  });
});
