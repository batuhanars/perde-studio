import type { Brand } from './brand';
import { createBrand, type BrandInput } from './brandWrite';
import { brandWriteEntries } from '../sync/brandWrite';

// Teslim Revize BF2: panelde yeni marka.
const AT = '2026-12-22T10:00:00.000Z';
const input = (name: string, extra: Partial<BrandInput> = {}): BrandInput => ({ name, supplierName: '', phone: '', email: '', address: '', note: '', ...extra });
const tac: Brand = { id: 'b1', name: 'Taç', supplierName: null, phone: null, email: null, address: null, note: null, createdAt: AT, archivedAt: null };

describe('createBrand', () => {
  it('kayıtsız marka geçerli; boş alanlar null; satır brands olarak gider', () => {
    const result = createBrand(input(' Zorlu ', { phone: '0532', supplierName: '  ' }), [tac], AT, 'b2');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.brand).toMatchObject({ id: 'b2', name: 'Zorlu', phone: '0532', supplierName: null, createdAt: AT, archivedAt: null });
    expect(result.similar).toEqual([]);
    expect(brandWriteEntries(result.brand).map((entry) => entry.table)).toEqual(['brands']);
  });
  it('aynı ad (büyük/küçük, Türkçe katlama) reddedilir ve mevcut döner', () => {
    const result = createBrand(input('TAÇ'), [tac], AT, 'b2');
    expect(result).toMatchObject({ ok: false, reason: 'exists', existing: { id: 'b1' } });
  });
  it('benzer ad uyarı olarak döner, yine de eklenir', () => {
    const result = createBrand(input('Taç Home'), [{ ...tac, name: 'Taç Hom' }], AT, 'b2');
    expect(result.ok).toBe(true);
  });
  it('boş ad ve e-postasız @ reddedilir', () => {
    expect(createBrand(input('  '), [], AT, 'x')).toMatchObject({ ok: false, reason: 'empty' });
    expect(createBrand(input('A', { email: 'abc' }), [], AT, 'x')).toMatchObject({ ok: false, reason: 'email' });
  });
});
