import type { Brand, BrandMergePlan } from '../domain/brand';
import type { Fabric } from '../domain/catalog';
import { brandToRow, fabricToRow } from '../persistence/rows';
import type { LocalRowEntry } from './pushPayload';

/**
 * Marka yazımlarını satır girdilerine çevirir (Teslim Revize BC, panel). `previous*` verilen satırlar var olan satırın
 * güncellemesidir (buluta yalnız değişen sütunlar gider). Tablet bunları kullanmaz: kendi store farkından yazar.
 */

/** Yeni marka ya da marka bilgisi düzenleme (+ ad değiştiyse o markanın kayıtlarının `brand` metni). */
export function brandWriteEntries(brand: Brand, previous?: Brand, rewrittenFabrics: readonly Fabric[] = [], previousFabrics: readonly Fabric[] = []): LocalRowEntry[] {
  const before = new Map(previousFabrics.map((fabric) => [fabric.id, fabric]));
  return [
    { table: 'brands', id: brand.id, row: brandToRow(brand), before: previous ? brandToRow(previous) : undefined },
    ...rewrittenFabrics.map((fabric): LocalRowEntry => ({
      table: 'fabrics',
      id: fabric.id,
      row: fabricToRow(fabric),
      before: before.has(fabric.id) ? fabricToRow(before.get(fabric.id)!) : undefined,
    })),
  ];
}

/** Boş markayı siler (Teslim Revize BF3): Birleştir'in katılan markalar için kullandığı yumuşak silme (`deleted`), tek satır. */
export function brandDeleteEntries(brand: Brand): LocalRowEntry[] {
  return [{ table: 'brands', id: brand.id, row: brandToRow(brand), deleted: 1, before: brandToRow(brand), beforeDeleted: 0 }];
}

/**
 * Birleştirme (tek işlem): kalan marka, katılan markalar `deleted`, taşınan/arşive giden kayıtlar. Yeni kayıtlar
 * `fabrics` satırı olarak (fiyat satırı değişmez). `brands` sunucuda `fabrics`ten önce işlenir.
 */
export function brandMergeEntries(
  plan: BrandMergePlan<Fabric>,
  previousKeep: Brand,
  removedBrands: readonly Brand[],
  previousFabrics: readonly Fabric[],
): LocalRowEntry[] {
  const before = new Map(previousFabrics.map((fabric) => [fabric.id, fabric]));
  return [
    { table: 'brands', id: plan.keep.id, row: brandToRow(plan.keep), before: brandToRow(previousKeep) },
    ...removedBrands.map((brand): LocalRowEntry => ({ table: 'brands', id: brand.id, row: brandToRow(brand), deleted: 1, before: brandToRow(brand), beforeDeleted: 0 })),
    ...plan.fabrics.map((fabric): LocalRowEntry => ({
      table: 'fabrics',
      id: fabric.id,
      row: fabricToRow(fabric),
      before: before.has(fabric.id) ? fabricToRow(before.get(fabric.id)!) : undefined,
    })),
  ];
}
