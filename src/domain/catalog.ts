import { parseNum } from './measurement';
import type { FabricUnit } from './types';

/**
 * Kumaş kataloğu, pile türleri ve dükkân ayarı (Fiyat contract §4a, §4b).
 *
 * Silme yok, arşiv var (F7): kumaş ve pile türü siparişte kullanılmış olabilir.
 * Arşivli kayıt seçicide ve katalog listesinde görünmez; onu kullanan katman
 * adını göstermeye devam eder (kayıt `fabrics`/`pleatTypes` dizisinde durur).
 */

/** Katalog kaydı. Birim fiyat `null` olabilir (girilmedi); `0` bunun yerine geçmez. */
export interface Fabric {
  id: string;
  brand: string;
  model: string;
  /** Renk/varyant; boşsa `null`, `""` saklanmaz. */
  color: string | null;
  unit: FabricUnit;
  unitPrice: number | null;
  /** Birim fiyatın son değiştiği an (ISO); fiyat hiç girilmediyse `null`. */
  priceUpdatedAt: string | null;
  /** Bir katmana en son seçildiği an (ISO); "Son Kullanılanlar" bundan sıralanır. */
  lastUsedAt: string | null;
  createdAt: string;
  archivedAt: string | null;
}

/** Pile türü = ad + katsayı (F9). Sıra ekleme sırası (`sortIndex`). */
export interface PleatType {
  id: string;
  sortIndex: number;
  name: string;
  /** Genişlik çarpanı; her zaman > 0. */
  ratio: number;
  archivedAt: string | null;
}

/** Dükkân ayarı. Pay `null` = girilmedi (F10); `0` geçerli bir paydır. */
export interface ShopSettings {
  fabricAllowanceCm: number | null;
}

/** Tek satırlık `shop_settings` tablosunun sabit kimliği. */
export const SHOP_SETTINGS_ID = 'shop';

export function defaultShopSettings(): ShopSettings {
  return { fabricAllowanceCm: null };
}

/** Türkçe büyük/küçük harf duyarsız karşılaştırma anahtarı ("İpek" = "ipek", "Işık" = "ışık"). */
function foldTr(text: string): string {
  return text.toLocaleLowerCase('tr');
}

/** Arşivlenmemiş kumaşlar. */
export function activeFabrics(fabrics: readonly Fabric[]): Fabric[] {
  return fabrics.filter((fabric) => fabric.archivedAt === null);
}

/**
 * Marka/model/renk içinde arama; arşivliler hariç. `unit` verilirse yalnız o
 * birimdeki kayıtlar (F6). Boş sorgu hepsini döner. Sıra: marka, model, renk
 * (Türkçe alfabetik, katalog listesinin sırası).
 */
export function searchFabrics(fabrics: readonly Fabric[], query: string, unit?: FabricUnit): Fabric[] {
  const needle = foldTr(query.trim());
  return activeFabrics(fabrics)
    .filter((fabric) => unit === undefined || fabric.unit === unit)
    .filter(
      (fabric) =>
        needle === '' || [fabric.brand, fabric.model, fabric.color ?? ''].some((field) => foldTr(field).includes(needle))
    )
    .sort(
      (a, b) =>
        a.brand.localeCompare(b.brand, 'tr') ||
        a.model.localeCompare(b.model, 'tr') ||
        (a.color ?? '').localeCompare(b.color ?? '', 'tr')
    );
}

/** Son kullanılan kumaşlar (`lastUsedAt` azalan), verilen birimde, arşivliler hariç; hiç kullanılmamışlar girmez. */
export function recentFabrics(fabrics: readonly Fabric[], unit: FabricUnit, limit = 6): Fabric[] {
  return activeFabrics(fabrics)
    .filter((fabric) => fabric.unit === unit && fabric.lastUsedAt !== null)
    .sort((a, b) => (b.lastUsedAt as string).localeCompare(a.lastUsedAt as string))
    .slice(0, limit);
}

/** "Taç – Gold – V2"; renk yoksa "Taç – Gold". */
export function fabricLabel(fabric: Pick<Fabric, 'brand' | 'model' | 'color'>): string {
  return [fabric.brand, fabric.model, fabric.color]
    .filter((part): part is string => part !== null && part !== '')
    .join(' – ');
}

/** Tekil markalar, Türkçe alfabetik; arşivli kumaşların markası girmez. */
export function brandsOf(fabrics: readonly Fabric[]): string[] {
  const brands = new Set(activeFabrics(fabrics).map((fabric) => fabric.brand));
  return [...brands].sort((a, b) => a.localeCompare(b, 'tr'));
}

export type PleatTypeValidation = { ok: true; name: string; ratio: number } | { ok: false; error: string };

/**
 * Pile türü girdisini doğrular (F9): ad boş olamaz, katsayı > 0 (virgül
 * kabul, `parseNum`), aynı ad iki kez olamaz (Türkçe harf duyarsız).
 * `existing` içinde arşivliler çakışma sayılmaz; düzenlemede kendi kaydı
 * `editingId` ile dışarıda bırakılır. Hata metinleri kullanıcıya görünür.
 */
export function validatePleatType(
  name: string,
  ratioInput: string,
  existing: readonly PleatType[],
  editingId?: string
): PleatTypeValidation {
  const trimmed = name.trim();
  if (trimmed === '') return { ok: false, error: 'Pile adı boş olamaz.' };

  const ratio = parseNum(ratioInput);
  if (ratio === null || ratio <= 0) return { ok: false, error: 'Katsayı sıfırdan büyük olmalı.' };

  const key = foldTr(trimmed);
  const duplicate = existing.some(
    (pleat) => pleat.archivedAt === null && pleat.id !== editingId && foldTr(pleat.name) === key
  );
  if (duplicate) return { ok: false, error: 'Bu adla bir pile türü zaten var.' };

  return { ok: true, name: trimmed, ratio };
}

/** Katalog birimlerinin ekran etiketi (`m2` → "m²"). */
export function fabricUnitLabel(unit: FabricUnit): string {
  return unit === 'm2' ? 'm²' : unit;
}

/** Marka çipi süzgeci: `brand` `null` ise hepsi ("Tümü"); sıra korunur. */
export function filterFabricsByBrand(fabrics: readonly Fabric[], brand: string | null): Fabric[] {
  return brand === null ? [...fabrics] : fabrics.filter((fabric) => fabric.brand === brand);
}

/** Katalog ekranı alt metni: "N kumaş · M marka" (arşivliler hariç). */
export function catalogSummary(fabrics: readonly Fabric[]): string {
  return `${activeFabrics(fabrics).length} kumaş · ${brandsOf(fabrics).length} marka`;
}

/**
 * Katalog listesinin boş durum metni (müşteri listesindeki iki ayrı metin
 * kalıbı): hiç kumaş yoksa "Henüz kumaş eklenmedi.", kumaş var ama arama/marka
 * süzgeci hiçbirini bırakmadıysa "Eşleşen kumaş bulunamadı.", aksi hâlde `null`.
 */
export function emptyCatalogMessage(activeCount: number, shownCount: number): string | null {
  if (activeCount === 0) return 'Henüz kumaş eklenmedi.';
  if (shownCount === 0) return 'Eşleşen kumaş bulunamadı.';
  return null;
}

/** Pile katsayısının gösterimi: `3` → "×3", `2.5` → "×2,5". */
export function formatPleatRatio(ratio: number): string {
  return `×${String(ratio).replace('.', ',')}`;
}

/** Kumaş formunun ham alanları (hepsi metin; birim çipten). */
export interface FabricFormValues {
  brand: string;
  model: string;
  color: string;
  unit: FabricUnit;
  priceText: string;
}

/** Forma yazılacak birim fiyat metni: `null` → boş, `670` → "670", `6.5` → "6,5". */
export function priceToText(price: number | null): string {
  return price === null ? '' : String(price).replace('.', ',');
}

/**
 * Kumaş formunu kayıt girdisine çevirir. Marka ve model zorunlu (kırpılmış).
 * Birim fiyat boş olabilir (`null`); doluysa `parseNum`dan geçmek zorunda,
 * ayrıştırılamayan metin sessizce `null`a düşmez, form geçersiz sayılır.
 */
export function buildFabricInput(
  values: FabricFormValues
): { ok: true; input: { brand: string; model: string; color: string; unit: FabricUnit; unitPrice: number | null } } | { ok: false } {
  if (values.brand.trim() === '' || values.model.trim() === '') return { ok: false };
  const priceBlank = values.priceText.trim() === '';
  const unitPrice = priceBlank ? null : parseNum(values.priceText);
  if (!priceBlank && unitPrice === null) return { ok: false };
  return {
    ok: true,
    input: { brand: values.brand, model: values.model, color: values.color, unit: values.unit, unitPrice },
  };
}

/** Kumaş seçicisinin üç sütunu (§5e): markalar, seçili markanın modelleri, seçili marka+modelin renk/varyantları. */
export interface FabricColumns {
  brands: string[];
  models: string[];
  variants: Fabric[];
}

/**
 * `fabrics` (arama ve birim süzgecinden geçmiş, `searchFabrics` sırasında)
 * listesinden sütunları kurar. Marka seçili değilse model sütunu boş; model
 * seçili değilse renk/varyant sütunu boş. Sıra girdinin sırasıdır (marka,
 * model, renk — Türkçe alfabetik).
 */
export function fabricColumns(fabrics: readonly Fabric[], brand: string | null, model: string | null): FabricColumns {
  const unique = (values: string[]) => [...new Set(values)];
  const brands = unique(fabrics.map((fabric) => fabric.brand));
  const models = brand === null ? [] : unique(fabrics.filter((fabric) => fabric.brand === brand).map((fabric) => fabric.model));
  const variants =
    brand === null || model === null
      ? []
      : fabrics.filter((fabric) => fabric.brand === brand && fabric.model === model);
  return { brands, models, variants };
}

/** Renk/varyant sütunundaki satır metni: renk yoksa "—" (renksiz kayıt yine seçilebilir). */
export function variantLabel(fabric: Pick<Fabric, 'color'>): string {
  return fabric.color ?? '—';
}

/** "Son Kullanılanlar" kartının model satırı: "Gold – V2" gibi model ve renk; renk yoksa yalnız model. */
export function recentModelLine(fabric: Pick<Fabric, 'model' | 'color'>): string {
  return [fabric.model, fabric.color].filter((part): part is string => part !== null && part !== '').join(' – ');
}
