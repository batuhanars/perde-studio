/**
 * Ürün tiplerinin TEK kaynağı (Teslim Revize L1). RN/Skia import etmez.
 *
 * Tip birleşimleri, etiketler, grup ve mekanik tip listesi buradan türer; başka
 * hiçbir yerde tekrar eden bir tip listesi tutulmaz (`theme/mechanicalRows`,
 * `ProductPicker`, `isMechanicalLayer`, katalog grubu hep buraya bakar).
 *
 * `type` değerleri ustanın esnaf terimidir, Türkçe ASCII kalır (CLAUDE.md §2b).
 * Sıra: `archiveSearch`/`contract`/`order` etiket listelerinin sırası; seçici
 * gruplara bölerken bu sırayı korur (Kumaş: Tül, Fon, Güneşlik · Mekanik: Stor,
 * Dikey Stor, Zebra, Tül Stor, Jaluzi, Plise, Katlama · Diğer: Rustik, Duvar Kağıdı).
 */

/** `fabric`: kumaşla yapılan perdeler · `mechanical`: kendi kutusunu isteyen mekanikler · `other`: geri kalanı. */
export type ProductGroup = 'fabric' | 'mechanical' | 'other';

export interface ProductTypeDefinition {
  type: string;
  label: string;
  group: ProductGroup;
}

/** Gruplar ve başlıkları, seçicideki sırayla (Teslim Revize L2). */
export const PRODUCT_GROUPS: readonly { group: ProductGroup; label: string }[] = [
  { group: 'fabric', label: 'Kumaş' },
  { group: 'mechanical', label: 'Mekanik' },
  { group: 'other', label: 'Diğer' },
];

export const PRODUCT_TYPES = [
  { type: 'tul', label: 'Tül', group: 'fabric' },
  { type: 'fon', label: 'Fon', group: 'fabric' },
  { type: 'guneslik', label: 'Güneşlik', group: 'fabric' },
  { type: 'rustik', label: 'Rustik', group: 'other' },
  { type: 'stor', label: 'Stor', group: 'mechanical' },
  { type: 'dikey_stor', label: 'Dikey Stor', group: 'mechanical' },
  { type: 'zebra', label: 'Zebra', group: 'mechanical' },
  { type: 'tul_stor', label: 'Tül Stor', group: 'mechanical' },
  { type: 'jaluzi', label: 'Jaluzi', group: 'mechanical' },
  { type: 'plise', label: 'Plise', group: 'mechanical' },
  { type: 'katlama', label: 'Katlama', group: 'mechanical' },
  { type: 'duvar_kagidi', label: 'Duvar Kağıdı', group: 'other' },
] as const satisfies readonly ProductTypeDefinition[];

export type ProductType = (typeof PRODUCT_TYPES)[number]['type'];
export type MechanicalProductType = Extract<(typeof PRODUCT_TYPES)[number], { group: 'mechanical' }>['type'];

/** Mekanik tipler, `PRODUCT_TYPES` sırasıyla. */
export const MECHANICAL_TYPES: readonly MechanicalProductType[] = PRODUCT_TYPES.filter(
  (definition) => definition.group === 'mechanical'
).map((definition) => definition.type as MechanicalProductType);

const MECHANICAL_SET: ReadonlySet<string> = new Set(MECHANICAL_TYPES);

/** Tip mekanik mi (kendi tuval dilimini ister). Bilinmeyen metin `false`. */
export function isMechanicalType(type: string): type is MechanicalProductType {
  return MECHANICAL_SET.has(type);
}

/** Ürün tipinin kullanıcıya görünen adı. Bilinmeyen tip gelirse (olmamalı) değerin kendisi. */
export function productTypeLabel(type: ProductType): string {
  return PRODUCT_TYPES.find((definition) => definition.type === type)?.label ?? type;
}

/**
 * Katalogdan seçim metinleri (Teslim Revize M7): kumaşla yapılan ürünlerde (tül, fon, güneşlik) ve rustikte
 * "Kumaş ve fiyat" / "Kumaş seçilmedi"; mekanik ve duvar kağıdında kumaş kelimesi yanlış, "Katalog ve fiyat" /
 * "Kayıt seçilmedi". Panel satırı düğmesi ve özet satırı bu tek yardımcıdan okur.
 */
export interface CatalogWording {
  /** Satırdaki katalog + fiyat düğmesinin metni. */
  pricingButton: string;
  /** Katalogdan hiçbir şey seçilmemişken özet satırında görünen metin. */
  noneSelected: string;
}

export function catalogNoun(type: ProductType): CatalogWording {
  return isMechanicalType(type) || type === 'duvar_kagidi'
    ? { pricingButton: 'Katalog ve fiyat', noneSelected: 'Kayıt seçilmedi' }
    : { pricingButton: 'Kumaş ve fiyat', noneSelected: 'Kumaş seçilmedi' };
}

/**
 * Bitişik bölme çiftindeki yer (L3): çiftli plisede `upper` (üst yarı) + `lower`
 * (alt yarı), tül storda `tul` + `stor`. Çiftin ilk bölmesi (`upper`, `tul`) "başlangıç",
 * ikincisi "izleyici"dir.
 */
export type PairPart = 'upper' | 'lower' | 'tul' | 'stor';

export const PAIR_PARTS: readonly PairPart[] = ['upper', 'lower', 'tul', 'stor'];

/** Çiftin ikinci bölmesi mi (`lower`, `stor`); tuvalde ayrı dilim/etiket almaz. */
export function isPairFollowerPart(part: PairPart | null | undefined): boolean {
  return part === 'lower' || part === 'stor';
}
