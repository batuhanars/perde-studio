import { brandFabricCount, type Brand, type MergeFabricLike } from './brand';
import { compareTurkish } from '../lib/text';
import { foldTurkish, matchesPhoneQuery } from './customer';

/** Marka listesi süzgeci: `used` katalogda kaydı olan, `unused` hiç kaydı olmayan (silinebilir) markalar. */
export type BrandUsageFilter = 'all' | 'used' | 'unused';

export interface BrandRow {
  brand: Brand;
  /** Kayıt sayısı (`brandFabricCount`: arşivliler dahil). */
  count: number;
}

/** Ada göre sıralı marka satırları, kayıt sayısıyla. */
export function brandRows(brands: readonly Brand[], fabrics: readonly MergeFabricLike[]): BrandRow[] {
  return [...brands].sort((a, b) => compareTurkish(a.name, b.name)).map((brand) => ({ brand, count: brandFabricCount(fabrics, brand) }));
}

/** Arama marka adı, tedarikçi ve telefonda; büyük/küçük harf ve Türkçe karakter duyarsız. Sıra korunur. */
export function filterBrandRows(rows: readonly BrandRow[], rawQuery: string, usage: BrandUsageFilter): BrandRow[] {
  const query = rawQuery.trim();
  const folded = foldTurkish(query);
  return rows.filter(({ brand, count }) => {
    if (usage !== 'all' && count > 0 !== (usage === 'used')) return false;
    if (query === '') return true;
    return [brand.name, brand.supplierName].some((text) => text !== null && foldTurkish(text).includes(folded)) || matchesPhoneQuery(brand.phone, query);
  });
}
