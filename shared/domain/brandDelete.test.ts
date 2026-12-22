import { canDeleteBrand, type Brand } from './brand';
import { brandDeleteEntries } from '../sync/brandWrite';

// Teslim Revize BF3: marka silme yalnız boş markada.
const brand: Brand = { id: 'b1', name: 'Taç', supplierName: null, phone: null, email: null, address: null, note: null, createdAt: '2026-12-22T10:00:00.000Z', archivedAt: null };
const fabric = (brandId: string | null, name: string, archived = false) => ({ id: `f-${name}`, category: 'fabric', brand: name, brandId, model: 'M', color: null, unit: 'mt', createdAt: 'x', archivedAt: archived ? 'x' : null });

describe('canDeleteBrand', () => {
  it('kaydı olmayan marka silinebilir', () => {
    expect(canDeleteBrand([], brand)).toBe(true);
    expect(canDeleteBrand([fabric('b2', 'Zorlu')], brand)).toBe(true);
  });
  it('kaydı olan (arşivli dahil) marka silinemez', () => {
    expect(canDeleteBrand([fabric('b1', 'Taç')], brand)).toBe(false);
    expect(canDeleteBrand([fabric('b1', 'Taç', true)], brand)).toBe(false);
  });
  it('silme yumuşak: tek brands satırı, deleted=1', () => {
    expect(brandDeleteEntries(brand)).toMatchObject([{ table: 'brands', id: 'b1', deleted: 1, beforeDeleted: 0 }]);
  });
});
