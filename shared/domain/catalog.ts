import { compareTurkish, toTurkishLowerCase, toTurkishUpperCase } from '../lib/text';
import { parseMoney, parseNum } from './measurement';
import type { FabricUnit, ProductType } from './types';

/**
 * Kumaş kataloğu, pile türleri ve dükkân ayarı (Fiyat contract §4a, §4b).
 *
 * Silme yok, arşiv var (F7): kumaş ve pile türü siparişte kullanılmış olabilir.
 * Arşivli kayıt seçicide ve katalog listesinde görünmez; onu kullanan katman
 * adını göstermeye devam eder (kayıt `fabrics`/`pleatTypes` dizisinde durur).
 */

/** Katalog grubu (Teslim K1). Sekme sırası `CATALOG_CATEGORIES` sırasıdır. */
export type CatalogCategory = 'fabric' | 'mechanical' | 'side_product' | 'accessory' | 'wallpaper';

export interface CatalogCategoryInfo {
  category: CatalogCategory;
  label: string;
  /** "+ Yeni ..." düğmesi ve yeni kayıt formunun başlığı. */
  newLabel: string;
  /** Grupta seçilebilir birimler, hep `UNIT_DISPLAY_ORDER` sırasında (Revize T1). Kumaş ve Mekanik'te üçü de seçilir (Revize R2). */
  allowedUnits: readonly FabricUnit[];
  /** Yeni kayıtta seçili gelen birim. */
  defaultUnit: FabricUnit;
}

/** Birim düğmelerinin sabit sırası: tür değişince düğmeler yer değiştirmesin (Revize T1). */
export const UNIT_DISPLAY_ORDER: readonly FabricUnit[] = ['mt', 'm2', 'adet'];

/** Tek tablo, tek yer: sekme sırası, etiketler ve izinli birimler (Teslim K1). */
export const CATALOG_CATEGORIES: readonly CatalogCategoryInfo[] = [
  { category: 'fabric', label: 'Kumaş', newLabel: 'Yeni Kumaş', allowedUnits: ['mt', 'm2', 'adet'], defaultUnit: 'mt' },
  { category: 'mechanical', label: 'Mekanik', newLabel: 'Yeni Mekanik', allowedUnits: ['mt', 'm2', 'adet'], defaultUnit: 'm2' },
  { category: 'side_product', label: 'Yan Ürün', newLabel: 'Yeni Yan Ürün', allowedUnits: ['mt', 'm2', 'adet'], defaultUnit: 'adet' },
  { category: 'accessory', label: 'Aksesuar', newLabel: 'Yeni Aksesuar', allowedUnits: ['mt', 'm2', 'adet'], defaultUnit: 'adet' },
  { category: 'wallpaper', label: 'Duvar Kağıdı', newLabel: 'Yeni Duvar Kağıdı', allowedUnits: ['m2', 'adet'], defaultUnit: 'adet' },
];

/** Fiyat penceresindeki "+ Yeni Tür" düğmesinin etiketi. Tür listesi Ayarlar → Türler'dedir (Revize AN). */
export const NEW_VARIANT_LABEL = 'Yeni Tür';

export function catalogCategoryInfo(category: CatalogCategory): CatalogCategoryInfo {
  return CATALOG_CATEGORIES.find((info) => info.category === category) ?? CATALOG_CATEGORIES[0];
}

/** Ürün katmanının kataloğu: tül/fon/güneşlik kumaş, mekanikler (stor, dikey stor, zebra, tül stor, jaluzi, plise, katlama) mekanik, rustik aksesuar, duvar kağıdı duvar kağıdı. */
export function categoryForProduct(type: ProductType): CatalogCategory {
  switch (type) {
    case 'tul':
    case 'fon':
    case 'guneslik':
      return 'fabric';
    case 'stor':
    case 'dikey_stor':
    case 'zebra':
    case 'tul_stor':
    case 'jaluzi':
    case 'plise':
    case 'katlama':
      return 'mechanical';
    case 'rustik':
      return 'accessory';
    case 'duvar_kagidi':
      return 'wallpaper';
  }
}

/**
 * Katalog kaydı (Teslim K1: yalnız kumaş değil, beş gruptan biri). `Fabric` adı
 * büyük yeniden adlandırma olmasın diye kaldı; artık "katalog kaydı" demektir.
 * Birim fiyat `null` olabilir (girilmedi); `0` bunun yerine geçmez.
 */
export interface Fabric {
  id: string;
  category: CatalogCategory;
  brand: string;
  /** Bağlı marka kaydı (Teslim Revize BB); henüz bağlanmamışsa `null`. `brand` metni her zaman marka adına eşittir. */
  brandId: string | null;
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

/**
 * Pile listesi gösterim sırası (Teslim D-a): en yeni üstte, yani `sortIndex`
 * azalan. Saklanan `sortIndex` değişmez; yeni dizi döner.
 */
export function pleatTypesNewestFirst<T extends Pick<PleatType, 'sortIndex'>>(pleats: readonly T[]): T[] {
  return [...pleats].sort((a, b) => b.sortIndex - a.sortIndex);
}

/**
 * Dükkân ayarı. Pay `null` = girilmedi (F10); `0` geçerli bir paydır. Firma
 * bilgisi (PDF Belge B-a) belge başlığına basılır; boş = `null`, `""` saklanmaz.
 */
export interface ShopSettings {
  fabricAllowanceCm: number | null;
  shopName: string | null;
  shopAddress: string | null;
  shopPhone: string | null;
  /** Logo (Logo contract): `data:image/png;base64,...` ya da `null`. */
  shopLogo: string | null;
  /** Vergi dairesi / vergi no (Teslim Revize P1): yalnız sözleşmede basılır; boş = `null`. Vergi no metin saklanır. */
  shopTaxOffice: string | null;
  shopTaxNumber: string | null;
  /**
   * Miktar kuralları (Teslim Revize V1): perdecinin ayarı, hazır değer yok. `null` = kural yok; girilirse `> 0`.
   * Plise ve diğer mekanikler için en az m²; yuvarlama adımı (ör. 0,10) metre ve m² önerisini yukarı yuvarlar.
   */
  minPliseM2: number | null;
  minMechanicalM2: number | null;
  quantityRoundStep: number | null;
  /**
   * Kurdele aralığı (Teslim Revize AI, cm): jaluzide kurdele bu aralıkla çizilir. `null` = girilmedi, 2 kurdele çizilir;
   * girilirse `> 0`. Yalnız çizimi etkiler, fiyatı değiştirmez.
   */
  ribbonSpacingCm: number | null;
  /**
   * Teslim bildirimi günü (Teslim Revize AK): teslim tarihinden kaç gün önce bildirim gelsin. `null` = ayar yok,
   * bildirim kurulmaz; girilirse tam sayı ve `>= 0` (`0` = teslim günü). Saat sabit 09:00 (yerel).
   */
  deliveryReminderDays: number | null;
}

/**
 * Perde türü (Teslim Revize V2): bir ürün tipinin ad + birim fiyat listesi ("Metal 16 mm", "Ahşap 25 mm").
 * Bu turda yalnız `jaluzi` için kullanılır, ama `productType` model olarak açık. Silme yok, arşiv var (pile
 * türü deseni): arşivli tür seçicide görünmez, kullanan satır adını göstermeye devam eder. Fiyat `null` olabilir.
 */
export interface ProductVariant {
  id: string;
  productType: ProductType;
  sortIndex: number;
  name: string;
  /** Fiyat birimi (Teslim Revize AG); eski türler m2. */
  unit: FabricUnit;
  /** TL / birim. */
  unitPrice: number | null;
  /**
   * Kod listesinden gelen türün anahtarı (Teslim Revize AN; plise: `PliseKind`). `null` = perdecinin serbest türü (jaluzi).
   * Anahtarlı satır tür kodda sabit olduğundan eklenmez/silinmez/adı değişmez; perdeci yalnız birim ve tutar girer.
   */
  optionKey: string | null;
  archivedAt: string | null;
}

const LOGO_DATA_URI_PREFIX = 'data:image/png;base64,';

/**
 * Logo yalnız PNG data URI olarak saklanır/basılır (Logo contract §3). Başka
 * önek (ya da boş gövde) HTML'e `src` olarak girmez; baş harfe düşülür.
 */
export function isLogoDataUri(value: string | null): value is string {
  return value !== null && value.startsWith(LOGO_DATA_URI_PREFIX) && value.length > LOGO_DATA_URI_PREFIX.length;
}

/** Bulut `company_settings.logo` sütununun karakter sınırı (Web D10a §3). Tablet denetlemez; panel kaydetmeden önce denetler. */
export const LOGO_MAX_DATA_URI_LENGTH = 262144;

/** Logo yok (`null`) ya da data URI bulut sınırı içinde mi. */
export function isLogoWithinLimit(dataUri: string | null): boolean {
  return dataUri === null || dataUri.length <= LOGO_MAX_DATA_URI_LENGTH;
}

/** Tek satırlık `shop_settings` tablosunun sabit kimliği. */
export const SHOP_SETTINGS_ID = 'shop';

export function defaultShopSettings(): ShopSettings {
  return {
    fabricAllowanceCm: null,
    shopName: null,
    shopAddress: null,
    shopPhone: null,
    shopLogo: null,
    shopTaxOffice: null,
    shopTaxNumber: null,
    minPliseM2: null,
    minMechanicalM2: null,
    quantityRoundStep: null,
    ribbonSpacingCm: null,
    deliveryReminderDays: null,
  };
}

/**
 * Firma adının baş harfleri (B-d/1; Rozet Rail R3: sol menü, Ayarlar kartı ve PDF başlığı ortak kullanır): ilk iki kelimenin ilk harfleri, tek kelimeyse
 * ilk iki harf; Türkçe büyük harf. Boş/`null` → "".
 */
export function shopInitials(name: string | null): string {
  if (name === null) return '';
  const words = name.trim().split(/\s+/).filter((word) => word !== '');
  if (words.length === 0) return '';
  const letters = words.length === 1 ? Array.from(words[0]).slice(0, 2) : words.slice(0, 2).map((word) => Array.from(word)[0]);
  return toTurkishUpperCase(letters.join(''));
}

/** Türkçe büyük/küçük harf duyarsız karşılaştırma anahtarı ("İpek" = "ipek", "Işık" = "ışık"). */
const foldTr = toTurkishLowerCase;

const sortedFabricsCache = new WeakMap<readonly Fabric[], readonly Fabric[]>();

/**
 * Aktif kumaşlar marka, model, renk sırasında. Sonuç diziye bağlı saklanır (store dizisi değişmez, yenisi kurulur):
 * arama her tuşta yeniden sıralamaz, yalnız süzer.
 */
function sortedActiveFabrics(fabrics: readonly Fabric[]): readonly Fabric[] {
  const cached = sortedFabricsCache.get(fabrics);
  if (cached !== undefined) return cached;
  const sorted = activeFabrics(fabrics).sort(
    (a, b) =>
      compareTurkish(a.brand, b.brand) || compareTurkish(a.model, b.model) || compareTurkish(a.color ?? '', b.color ?? '')
  );
  sortedFabricsCache.set(fabrics, sorted);
  return sorted;
}

/** Arşivlenmemiş kumaşlar. */
export function activeFabrics(fabrics: readonly Fabric[]): Fabric[] {
  return fabrics.filter((fabric) => fabric.archivedAt === null);
}

/**
 * Seçici kapsamı (Teslim K3): `unit` ve `category` verilmişse ikisi de tutmalı.
 * Birim ve grup süzgeci tek yerde; `searchFabrics` ve `recentFabrics` bunu kullanır.
 */
function inScope(fabric: Fabric, unit: FabricUnit | readonly FabricUnit[] | undefined, category: CatalogCategory | undefined): boolean {
  const units = unit === undefined ? null : typeof unit === 'string' ? [unit] : unit;
  return (units === null || units.includes(fabric.unit)) && (category === undefined || fabric.category === category);
}

/** Bir gruptaki aktif kayıtlar (katalog sekmesi), `searchFabrics` sırasında. */
export function fabricsInCategory(fabrics: readonly Fabric[], category: CatalogCategory): Fabric[] {
  return searchFabrics(fabrics, '', undefined, category);
}

/**
 * Marka/model/renk içinde arama; arşivliler hariç. `unit` verilirse yalnız o
 * birimdeki kayıtlar (F6), `category` verilirse yalnız o gruptakiler (K3). Boş sorgu hepsini döner. Sıra: marka, model, renk
 * (Türkçe alfabetik, katalog listesinin sırası).
 */
export function searchFabrics(
  fabrics: readonly Fabric[],
  query: string,
  unit?: FabricUnit | readonly FabricUnit[],
  category?: CatalogCategory
): Fabric[] {
  const needle = foldTr(query.trim());
  return sortedActiveFabrics(fabrics)
    .filter((fabric) => inScope(fabric, unit, category))
    .filter(
      (fabric) =>
        needle === '' || [fabric.brand, fabric.model, fabric.color ?? ''].some((field) => foldTr(field).includes(needle))
    );
}

/** Son kullanılan kumaşlar (`lastUsedAt` azalan), verilen birimde (`undefined` = her birim), arşivliler hariç; hiç kullanılmamışlar girmez. */
export function recentFabrics(
  fabrics: readonly Fabric[],
  unit: FabricUnit | readonly FabricUnit[] | undefined,
  limit = 6,
  category?: CatalogCategory
): Fabric[] {
  return activeFabrics(fabrics)
    .filter((fabric) => inScope(fabric, unit, category) && fabric.lastUsedAt !== null)
    .sort((a, b) => (b.lastUsedAt as string).localeCompare(a.lastUsedAt as string))
    .slice(0, limit);
}

/** "Taç – Gold – V2"; renk yoksa "Taç – Gold". */
export function fabricLabel(fabric: Pick<Fabric, 'brand' | 'model' | 'color'>): string {
  return [fabric.brand, fabric.model, fabric.color]
    .filter((part): part is string => part !== null && part !== '')
    .join(' – ');
}

/** İki marka/model adı aynı grupta mı: kırpılmış, Türkçe büyük/küçük harf duyarsız ("Tac" = "tac" = "TAC"). */
export function sameName(a: string, b: string): boolean {
  return foldTr(a.trim()) === foldTr(b.trim());
}

/**
 * Adları büyük/küçük harf duyarsız gruplar; her grubun görünen yazılışı
 * grupta İLK EKLENEN kaydın (en eski `createdAt`) yazılışıdır. Eşitlikte
 * girdi sırasındaki ilk kayıt kazanır. Sıra: ilk görülen grup sırası.
 */
function groupNames(items: ReadonlyArray<{ name: string; createdAt: string }>): string[] {
  const groups = new Map<string, { name: string; createdAt: string }>();
  for (const item of items) {
    const key = foldTr(item.name.trim());
    const current = groups.get(key);
    if (current === undefined || item.createdAt < current.createdAt) {
      groups.set(key, { name: item.name.trim(), createdAt: item.createdAt });
    }
  }
  return [...groups.values()].map((group) => group.name);
}

/** Tekil markalar (büyük/küçük harf duyarsız gruplu), Türkçe alfabetik; arşivli kumaşların markası girmez. */
export function brandsOf(fabrics: readonly Fabric[]): string[] {
  const brands = groupNames(activeFabrics(fabrics).map((fabric) => ({ name: fabric.brand, createdAt: fabric.createdAt })));
  return brands.sort(compareTurkish);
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

/**
 * Tür farkı olan ürün tipleri (Teslim Revize AN). Jaluzi: tür listesi perdecinin (ekler, adlandırır, arşivler), seçim fiyat
 * penceresinde. Plise: tür listesi koddan (`PliseKind`), perdeci yalnız birim ve tutar girer, seçim ölçü ekranı seçeneklerinde.
 */
/** Serbest listeli tür ürünleri: liste perdecinin, seçim fiyat penceresinde (`pricing.variantId`). Yeni ürün: buraya tek satır. */
export const FREE_LIST_VARIANT_TYPES: readonly ProductType[] = ['jaluzi'];
/** Kod listeli tür ürünleri: liste koddan, satırlar `optionKey` ile, seçim ölçü ekranı seçeneklerinde (bugün plise). */
export const CODE_LIST_VARIANT_TYPES: readonly ProductType[] = ['plise'];
export const VARIANT_PRODUCT_TYPES: readonly ProductType[] = [...FREE_LIST_VARIANT_TYPES, ...CODE_LIST_VARIANT_TYPES];

/** Ürün tipinin tür farkı var mı. */
export function hasProductVariants(type: ProductType): boolean {
  return VARIANT_PRODUCT_TYPES.includes(type);
}

/** Fiyat penceresinde "Tür" seçimi olan tip (AN: yalnız jaluzi; plisede tür ölçü ekranı seçeneklerindedir). */
export function hasVariantPicker(type: ProductType, freeTypes: readonly ProductType[] = FREE_LIST_VARIANT_TYPES): boolean {
  return freeTypes.includes(type);
}

/** Plise türünün fiyat satırı (`optionKey` = `PliseKind`); satır yoksa `undefined` (birim m², tutar boş = ücretsiz). */
export function findPliseKindVariant(variants: readonly ProductVariant[], kind: string): ProductVariant | undefined {
  return variants.find((variant) => variant.productType === 'plise' && variant.optionKey === kind && variant.archivedAt === null);
}

/** Tür tutarı ücretli mi: boş (`null`) ya da `0` ücretsizdir (AN/3). */
export function isPaidVariant(variant: Pick<ProductVariant, 'unitPrice'>): boolean {
  return variant.unitPrice !== null && variant.unitPrice > 0;
}

/**
 * Bir ürün tipinin aktif (arşivsiz) türleri, gösterim sırası: en yeni üstte (`sortIndex` azalan; pile türü ve
 * müşteri listesiyle aynı kural). Saklanan `sortIndex` değişmez; yeni dizi döner.
 */
export function activeVariantsOf(variants: readonly ProductVariant[], productType: ProductType): ProductVariant[] {
  return variants
    .filter((variant) => variant.archivedAt === null && variant.productType === productType && variant.optionKey === null)
    .sort((a, b) => b.sortIndex - a.sortIndex);
}

/**
 * Satırın kumaş sütunu metinleri (Revize V2, AN6/26): ana metin HER ZAMAN katalog kaydının etiketi (pizza modelinde ürünün
 * kimliği kayıttır; kayıt yoksa `null`), tür seçiliyse ikinci satır türün adı, yoksa `null`. Arşivli tür ve kayıt da
 * bulunur (F7). Özet, hızlı menü, teklif ve föy aynı fonksiyondan okur.
 */
export function layerFabricLines(
  pricing: { fabricId: string | null; variantId: string | null },
  fabrics: readonly Pick<Fabric, 'id' | 'brand' | 'model' | 'color'>[],
  variants: readonly Pick<ProductVariant, 'id' | 'name'>[]
): { name: string | null; sub: string | null } {
  const fabric = fabrics.find((candidate) => candidate.id === pricing.fabricId);
  const variant = pricing.variantId === null ? undefined : variants.find((candidate) => candidate.id === pricing.variantId);
  const fabricText = fabric === undefined ? null : fabricLabel(fabric);
  return { name: fabricText, sub: variant === undefined ? null : variant.name };
}

/** TL alanı ayrıştırılamayınca gösterilen tek hata metni (`parseMoney`den geçen bütün alanlar, AN6/30a). */
export const MONEY_PARSE_ERROR = 'Geçersiz tutar. Ondalık için virgül kullanın (12,5).';

/** Para alanı metni dolu ama `parseMoney` ayrıştıramıyorsa `MONEY_PARSE_ERROR`, değilse `null` (boş alan hata değildir). */
export function moneyTextError(text: string): string | null {
  return text.trim() === '' || parseMoney(text) !== null ? null : MONEY_PARSE_ERROR;
}

export type ProductVariantValidation = { ok: true; name: string; unit: FabricUnit; unitPrice: number | null } | { ok: false; error: string };

/**
 * Perde türü girdisini doğrular (Revize V2): ad boş olamaz, aynı ürün tipinde aynı ad iki kez olamaz (Türkçe
 * harf duyarsız, arşivliler çakışma sayılmaz; yalnız birimi farklı aynı ad da yinelemedir). Fiyat (TL / birim) boş olabilir (`null`); doluysa `parseMoney`den
 * geçmek zorunda ve negatif olamaz, ayrıştırılamayan metin sessizce `null`a düşmez. Düzenlemede kendi kaydı
 * `editingId` ile dışarıda bırakılır. Hata metinleri kullanıcıya görünür.
 */
export function validateProductVariant(
  name: string,
  priceText: string,
  productType: ProductType,
  existing: readonly ProductVariant[],
  editingId?: string,
  unit: FabricUnit = 'm2'
): ProductVariantValidation {
  const trimmed = name.trim();
  if (trimmed === '') return { ok: false, error: 'Tür adı boş olamaz.' };

  let unitPrice: number | null = null;
  if (priceText.trim() !== '') {
    unitPrice = parseMoney(priceText);
    if (unitPrice === null || unitPrice < 0) return { ok: false, error: MONEY_PARSE_ERROR };
  }

  const key = foldTr(trimmed);
  const duplicate = existing.some(
    (variant) =>
      variant.archivedAt === null && variant.productType === productType && variant.id !== editingId && foldTr(variant.name) === key
  );
  if (duplicate) return { ok: false, error: 'Bu adla bir tür zaten var.' };

  return { ok: true, name: trimmed, unit, unitPrice };
}

/** Katalog birimlerinin ekran etiketi (`m2` → "m²"). */
export function fabricUnitLabel(unit: FabricUnit): string {
  return unit === 'm2' ? 'm²' : unit;
}

/** Marka çipi süzgeci: `brand` `null` ise hepsi ("Tümü"); sıra korunur. */
export function filterFabricsByBrand(fabrics: readonly Fabric[], brand: string | null): Fabric[] {
  return brand === null ? [...fabrics] : fabrics.filter((fabric) => sameName(fabric.brand, brand));
}

/** Katalog ekranı alt metni: seçili grup için "N kayıt · M marka" (arşivliler hariç). */
export function catalogSummary(fabrics: readonly Fabric[], category: CatalogCategory): string {
  const inGroup = fabricsInCategory(fabrics, category);
  return `${inGroup.length} kayıt · ${brandsOf(inGroup).length} marka`;
}

/**
 * Katalog listesinin boş durum metni (müşteri listesindeki iki ayrı metin
 * kalıbı): hiç kayıt yoksa "Henüz kayıt eklenmedi.", kayıt var ama arama/marka
 * süzgeci hiçbirini bırakmadıysa "Eşleşen kayıt bulunamadı.", aksi hâlde `null`.
 */
export function emptyCatalogMessage(activeCount: number, shownCount: number): string | null {
  if (activeCount === 0) return 'Henüz kayıt eklenmedi.';
  if (shownCount === 0) return 'Eşleşen kayıt bulunamadı.';
  return null;
}

/** Pile katsayısının gösterimi: `3` → "×3", `2.5` → "×2,5". */
export function formatPleatRatio(ratio: number): string {
  return `×${String(ratio).replace('.', ',')}`;
}

/** Kumaş formunun ham alanları (hepsi metin; birim çipten). */
export interface FabricFormValues {
  category: CatalogCategory;
  brand: string;
  model: string;
  color: string;
  unit: FabricUnit;
  priceText: string;
}

/** Kayıt öncesi kumaş kimliği: grup + marka + model + renk + birim (birim fiyat anahtarın parçası değil). */
export interface FabricIdentity {
  category: CatalogCategory;
  brand: string;
  model: string;
  color: string | null;
  unit: FabricUnit;
}

/** Hata metni: aynı kumaş zaten katalogda (Fiyat Düzeltme D3). */
export const DUPLICATE_FABRIC_ERROR = 'Bu kayıt katalogda zaten var.';

/**
 * Aktif (arşivsiz) kayıtlar arasında marka + model + renk + birim aynı olan
 * kumaşı bulur (Fiyat Düzeltme D3). Karşılaştırma kırpılmış, Türkçe küçük
 * harfe çevrilmiş metinle (`foldTr`, `searchFabrics` ile aynı); boş renk ile
 * `null` aynı sayılır; grup da kimliğe girer (aynı ad iki ayrı grupta olabilir, K1). Düzenlemede kaydın kendisi (`editingId`) çakışma değildir.
 */
export function findDuplicateFabric(
  existing: readonly Fabric[],
  candidate: FabricIdentity,
  editingId?: string
): Fabric | undefined {
  const key = fabricIdentityKey(candidate);
  return activeFabrics(existing).find((fabric) => fabric.id !== editingId && fabricIdentityKey(fabric) === key);
}

function fabricIdentityKey(fabric: FabricIdentity): string {
  return [fabric.category, fabric.brand, fabric.model, fabric.color ?? '', fabric.unit].map((part) => foldTr(part.trim())).join('\u0000');
}

/**
 * Katalog kaydının sipariş kalemi formuna KOPYASI (Teslim K5): ad `fabricLabel`, birim ve
 * birim fiyat metni. Miktar elle kalır. Kalem sonradan katalog fiyatı değişse de aynı kalır.
 */
export function orderItemDraftFromFabric(fabric: Fabric): { name: string; unit: FabricUnit; priceText: string } {
  return { name: fabricLabel(fabric), unit: fabric.unit, priceText: priceToText(fabric.unitPrice) };
}

/** Forma yazılacak birim fiyat metni: `null` → boş, `670` → "670", `6.5` → "6,5". */
export function priceToText(price: number | null): string {
  return price === null ? '' : String(price).replace('.', ',');
}

/**
 * Kumaş formunu kayıt girdisine çevirir. Marka ve model zorunlu (kırpılmış).
 * Birim fiyat boş olabilir (`null`); doluysa `parseMoney`den (binlik noktalı Türkçe biçim) geçmek zorunda,
 * ayrıştırılamayan metin sessizce `null`a düşmez, form geçersiz sayılır.
 */
export function buildFabricInput(
  values: FabricFormValues
): { ok: true; input: { category: CatalogCategory; brand: string; model: string; color: string; unit: FabricUnit; unitPrice: number | null } } | { ok: false } {
  if (values.brand.trim() === '' || values.model.trim() === '') return { ok: false };
  const priceBlank = values.priceText.trim() === '';
  const unitPrice = priceBlank ? null : parseMoney(values.priceText);
  if (!priceBlank && unitPrice === null) return { ok: false };
  return {
    ok: true,
    input: { category: values.category, brand: values.brand, model: values.model, color: values.color, unit: values.unit, unitPrice },
  };
}

export type LineItemCatalogSave =
  | { ok: true; input: { category: CatalogCategory; brand: string; model: string; color: string; unit: FabricUnit; unitPrice: number | null }; label: string }
  | { ok: false; error: string | null };

/**
 * "Kataloğa da kaydet" (Teslim Revize AN/19-21): elle yazılan ek kalem / aksesuarın katalog kaydı girdisi. Grup formun
 * kategorisi (ek kalem `side_product`, aksesuar `accessory`), birim ve birim fiyat formdan; Marka* ve Model* zorunlu
 * (kırpılmış, boşsa `error: null` = Kaydet pasif, hata metni yok). Kalemin adı yeni kaydın `fabricLabel`ı olur
 * ("Marka – Model"; katalogdan seçilmiş kalemle aynı biçim). Aynı kayıt zaten varsa (`findDuplicateFabric`)
 * `DUPLICATE_FABRIC_ERROR` döner ve kayıt açılmaz. Birim fiyat `parseMoney`den geçer, ayrıştırılamayan metin geçersizdir.
 */
export function buildLineItemCatalogSave(
  values: { category: CatalogCategory; brand: string; model: string; unit: FabricUnit; priceText: string },
  fabrics: readonly Fabric[]
): LineItemCatalogSave {
  const built = buildFabricInput({ ...values, brand: values.brand.trim(), model: values.model.trim(), color: '' });
  if (!built.ok) return { ok: false, error: null };
  const { brand, model } = built.input;
  if (findDuplicateFabric(fabrics, { category: values.category, brand, model, color: null, unit: values.unit }) !== undefined) {
    return { ok: false, error: DUPLICATE_FABRIC_ERROR };
  }
  return { ok: true, input: built.input, label: fabricLabel({ brand, model, color: null }) };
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
 * seçili değilse renk/varyant sütunu boş. Marka ve model büyük/küçük harf duyarsız
 * gruplanır (Küçük Tur T2), görünen yazılış gruptaki ilk eklenenin; sütunlar Türkçe
 * alfabetik, varyantlar girdinin sırasında.
 */
export function fabricColumns(fabrics: readonly Fabric[], brand: string | null, model: string | null): FabricColumns {
  const toItems = (list: readonly Fabric[], pick: (fabric: Fabric) => string) =>
    list.map((fabric) => ({ name: pick(fabric), createdAt: fabric.createdAt }));
  const alphabetical = (names: string[]) => names.sort(compareTurkish);
  const brands = alphabetical(groupNames(toItems(fabrics, (fabric) => fabric.brand)));
  const ofBrand = brand === null ? [] : fabrics.filter((fabric) => sameName(fabric.brand, brand));
  const models = alphabetical(groupNames(toItems(ofBrand, (fabric) => fabric.model)));
  const variants = model === null ? [] : ofBrand.filter((fabric) => sameName(fabric.model, model));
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
