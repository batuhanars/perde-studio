import type { Brand } from '../domain/brand';
import type { Fabric } from '../domain/catalog';
import { editBrand } from '../domain/brandWrite';
import { mergeBrandsPlan, createBrandNamed } from '../domain/brandWrite';
import { brandMergeEntries, brandWriteEntries } from './brandWrite';
import { buildPushPayloadFromRows } from './pushPayload';

const T0 = '2026-10-10T08:00:00.000Z';
const AT = '2026-12-22T09:00:00.000Z';
const brand = (id: string, name: string, over: Partial<Brand> = {}): Brand => ({
  id, name, supplierName: null, phone: null, email: null, address: null, note: null, createdAt: T0, archivedAt: null, ...over,
});
const fabric = (id: string, brandName: string, brandId: string | null, model: string, over: Partial<Fabric> = {}): Fabric => ({
  id, category: 'fabric', brand: brandName, brandId, model, color: null, unit: 'mt', unitPrice: null, priceUpdatedAt: null, lastUsedAt: null, createdAt: T0, archivedAt: null, ...over,
});

function payloadOf(rows: Parameters<typeof buildPushPayloadFromRows>[0]) {
  const built = buildPushPayloadFromRows(rows);
  if (!built.ok) throw new Error(built.detail);
  return built.payload.tables;
}

describe('marka yazımı (Teslim BC, panel yolu)', () => {
  it('yeni marka: tek `brands` satırı, yalnız ad dolu', () => {
    const created = createBrandNamed('Yeni Marka', [], AT, 'b1');
    if (!created.ok) throw new Error('beklenmedi');
    const tables = payloadOf(brandWriteEntries(created.brand));
    expect(tables.brands).toHaveLength(1);
    expect(tables.brands![0]).toMatchObject({ id: 'b1', name: 'Yeni Marka' });
    expect(tables.fabrics).toBeUndefined();
  });

  it('marka bilgisi düzenleme: yalnız değişen sütunlar gider; ad değişmediyse kumaş satırı yazılmaz', () => {
    const before = brand('b1', 'Taç');
    const edited = editBrand(before, { name: 'Taç', supplierName: 'Tedarik A', phone: '0500', email: 'a@b.c', address: '', note: '' }, [before], [fabric('f1', 'Taç', 'b1', 'Gold')]);
    if (!edited.ok) throw new Error('beklenmedi');
    expect(edited.fabrics).toEqual([]);
    const tables = payloadOf(brandWriteEntries(edited.brand, before, edited.fabrics, []));
    expect(tables.brands![0]).toMatchObject({ id: 'b1', supplier_name: 'Tedarik A', phone: '0500', email: 'a@b.c' });
    expect(tables.brands![0]).not.toHaveProperty('name');
    expect(tables.fabrics).toBeUndefined();
  });

  it('ad değişince o markanın bütün kayıtlarının brand metni AYNI yazımda yazılır', () => {
    const before = brand('b1', 'Perdekor');
    const fabrics = [fabric('f1', 'Perdekor', 'b1', 'A'), fabric('f2', 'Perdekor', 'b1', 'B', { archivedAt: T0 }), fabric('f3', 'Başka', 'b2', 'C')];
    const edited = editBrand(before, { name: 'Perdekör', supplierName: '', phone: '', email: '', address: '', note: '' }, [before, brand('b2', 'Başka')], fabrics);
    if (!edited.ok) throw new Error('beklenmedi');
    expect(edited.fabrics.map((f) => f.id)).toEqual(['f1', 'f2']); // arşivli kayıt da
    const tables = payloadOf(brandWriteEntries(edited.brand, before, edited.fabrics, fabrics));
    expect(tables.brands![0]).toMatchObject({ id: 'b1', name: 'Perdekör' });
    expect(tables.fabrics!.map((row) => [row.id, row.brand])).toEqual([['f1', 'Perdekör'], ['f2', 'Perdekör']]);
  });

  it('kurallar: başka markayla "zaten var" ad reddedilir; benzer ad uyarıyla kaydedilir; boş ad ve geçersiz e-posta reddedilir', () => {
    const a = brand('a', 'Dowry Art');
    const b = brand('b', 'Perdekor');
    const input = { name: '', supplierName: '', phone: '', email: '', address: '', note: '' };
    expect(editBrand(b, { ...input, name: 'DowryArt' }, [a, b], [])).toMatchObject({ ok: false, reason: 'exists' });
    const similar = editBrand(b, { ...input, name: 'Perekor' }, [a, b, brand('c', 'Perdekör')], []);
    expect(similar.ok).toBe(true);
    expect(editBrand(b, { ...input, name: '  ' }, [a, b], [])).toMatchObject({ ok: false, reason: 'empty' });
    expect(editBrand(b, { ...input, name: 'Perdekor', email: 'adres-yok' }, [a, b], [])).toMatchObject({ ok: false, reason: 'email' });
    // Kendi adıyla (büyük/küçük harf farkıyla) kaydetmek reddedilmez.
    expect(editBrand(b, { ...input, name: 'PERDEKOR' }, [a, b], []).ok).toBe(true);
  });

  it('birleştirme: kalan marka güncellenir, katılan `deleted`, kayıtlar taşınır, ikizin yenisi arşive; fabric_prices yazılmaz', () => {
    const keep = brand('k', 'Taç', { phone: '0500' });
    const join = brand('m', 'Tac', { supplierName: 'Tedarik A' });
    const fabrics = [
      fabric('old', 'Taç', 'k', 'Blackout', { color: 'Beyaz', createdAt: '2026-10-01T00:00:00.000Z' }),
      fabric('new', 'Tac', 'm', 'Blackout', { color: 'Beyaz', createdAt: '2026-11-01T00:00:00.000Z' }),
      fabric('other', 'Tac', 'm', 'Silver'),
    ];
    const plan = mergeBrandsPlan([keep, join], fabrics, 'k', ['m'], AT)!;
    const tables = payloadOf(brandMergeEntries(plan, keep, [join], fabrics));
    expect(tables.brands!.find((row) => row.id === 'k')).toMatchObject({ supplier_name: 'Tedarik A' });
    expect(tables.brands!.find((row) => row.id === 'm')).toMatchObject({ deleted: true });
    expect(tables.fabrics!.map((row) => row.id).sort()).toEqual(['new', 'other']);
    expect(tables.fabrics!.find((row) => row.id === 'new')).toMatchObject({ brand: 'Taç', brand_id: 'k', archived_at: AT });
    expect(tables.fabrics!.find((row) => row.id === 'other')).toMatchObject({ brand: 'Taç', brand_id: 'k' });
    expect(tables.fabrics!.find((row) => row.id === 'other')).not.toHaveProperty('archived_at');
    expect(tables.fabric_prices).toBeUndefined();
    expect(tables.orders).toBeUndefined(); // siparişlere dokunulmaz
  });
});
