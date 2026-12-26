import { compareTurkish, toTurkishLowerCase } from '../lib/text';

/**
 * Marka (Teslim Revize BB, Marka 1): firma geneli marka kaydı; tedarikçi bilgisi markaya bağlıdır.
 * Model ayrı tablo DEĞİLDİR (`fabrics.model` kalır). `brandKey` bulutta `app.brand_key(text)` ile BİREBİR aynı sonucu verir
 * (`supabase/migrations/20261223000000_brands.sql`); iki tarafın ortak örnekleri `brand.test.ts` ve `supabase/tests/brands.test.sql`.
 */
export interface Brand {
  id: string;
  name: string;
  supplierName: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  note: string | null;
  createdAt: string;
  archivedAt: string | null;
}

/** Türkçe harf katlama (SQL `translate` ile aynı eşleme): İ I ı -> i, Ç ç -> c, Ğ ğ -> g, Ö ö -> o, Ş ş -> s, Ü ü -> u. */
const TURKISH_FOLD: Readonly<Record<string, string>> = {
  İ: 'i',
  I: 'i',
  ı: 'i',
  Ç: 'c',
  ç: 'c',
  Ğ: 'g',
  ğ: 'g',
  Ö: 'o',
  ö: 'o',
  Ş: 's',
  ş: 's',
  Ü: 'u',
  ü: 'u',
};

/**
 * Marka eşleme anahtarı: trim -> Türkçe harf katlama -> küçük harf (yerel ayarsız, katlamadan SONRA ASCII) ->
 * `[a-z0-9]` dışındaki her şeyi sil. "Dowry Art" = "DowryArt" = "dowryart"; "Taç" = "Tac" = "TAÇ" = "tac".
 */
export function brandKey(name: string): string {
  let folded = '';
  for (const char of name.trim()) folded += TURKISH_FOLD[char] ?? char;
  return folded.toLowerCase().replace(/[^a-z0-9]/g, '');
}

// ---------------------------------------------------------------------------
// Teslim Revize BC: marka kuralları (combo, uyarılar, şüpheli gruplar, birleştirme planı). Hepsi saf.
// ---------------------------------------------------------------------------

/** "Benzer" kuralı yalnız bu uzunlukta ve üstündeki anahtarlarda çalışır ("Nona" ↔ "Nova" benzer sayılmaz). */
export const SIMILAR_BRAND_MIN_KEY_LENGTH = 5;

/** İki dizi arasında tam olarak tek ekleme, silme ya da değiştirme farkı var mı (Levenshtein mesafesi 1)? */
function withinOneEdit(a: string, b: string): boolean {
  if (a === b) return false;
  const lengthDiff = a.length - b.length;
  if (Math.abs(lengthDiff) > 1) return false;
  const [long, short] = a.length >= b.length ? [a, b] : [b, a];
  let i = 0;
  while (i < short.length && long[i] === short[i]) i += 1;
  if (lengthDiff === 0) return long.slice(i + 1) === short.slice(i + 1);
  return long.slice(i + 1) === short.slice(i);
}

/** "Benzer, kontrol edin": anahtarlar eşit değil, tek harf farkı var ve ikisi de 5+ karakter. */
export function areSimilarKeys(keyA: string, keyB: string): boolean {
  return keyA.length >= SIMILAR_BRAND_MIN_KEY_LENGTH && keyB.length >= SIMILAR_BRAND_MIN_KEY_LENGTH && withinOneEdit(keyA, keyB);
}

/** "Zaten var": boş anahtar (yalnız noktalama/boşluk) hiçbir şeyle eşleşmez. */
export function areSameBrandNames(a: string, b: string): boolean {
  const keyA = brandKey(a);
  return keyA !== '' && keyA === brandKey(b);
}

/** Yazılan ada "zaten var" eşleşen marka (arşivliler dahil; silinmişler zaten listede yok). En eski kayıt kazanır. */
export function findExistingBrand(brands: readonly Brand[], name: string): Brand | undefined {
  const key = brandKey(name);
  if (key === '') return undefined;
  return [...brands].sort(byCreatedThenId).find((brand) => brandKey(brand.name) === key);
}

/** Yazılan ada "benzer" (ama "zaten var" olmayan) markalar, ada göre sıralı. */
export function findSimilarBrands(brands: readonly Brand[], name: string): Brand[] {
  const key = brandKey(name);
  return brands.filter((brand) => areSimilarKeys(key, brandKey(brand.name))).sort(byName);
}

function byName(a: Brand, b: Brand): number {
  return compareTurkish(a.name, b.name) || (a.id < b.id ? -1 : 1);
}

function byCreatedThenId(a: Brand, b: Brand): number {
  return a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : a.id < b.id ? -1 : 1;
}

/** Marka combo'sunun görünümü (§2): süzülmüş liste + "Yeni marka" satırı kararı + uyarılar. */
export interface BrandChoices {
  /** Listede gösterilecek mevcut markalar; "zaten var" eşleşen başta, geri kalanı ada göre. */
  matches: Brand[];
  /** "Bu marka zaten var: X" (varsa "Yeni marka" satırı ÇIKMAZ). */
  existing: Brand | null;
  /** "Benzer marka var: X. Kontrol edin." (yalnız "Yeni marka" satırı çıkıyorsa anlamlı). */
  similar: Brand[];
  /** Listenin sonunda "Yeni marka: X" satırı çıkar mı. */
  canCreate: boolean;
  /** Yeni markanın kırpılmış adı. */
  newName: string;
}

/** `query`: kutuya yazılan metin. Boş sorguda bütün markalar ada göre, yeni marka satırı yok. */
export function brandChoices(brands: readonly Brand[], query: string): BrandChoices {
  const newName = query.trim();
  const key = brandKey(query);
  if (key === '') return { matches: [...brands].sort(byName), existing: null, similar: [], canCreate: false, newName };
  const existing = findExistingBrand(brands, query) ?? null;
  const filtered = brands.filter((brand) => brandKey(brand.name).includes(key)).sort(byName);
  const matches = existing === null ? filtered : [existing, ...filtered.filter((brand) => brand.id !== existing.id)];
  const similar = existing === null ? findSimilarBrands(brands, query) : [];
  return { matches, existing, similar, canCreate: existing === null, newName };
}

/**
 * Şüpheli gruplar (§1.4): "zaten var" ya da "benzer" ilişkisiyle bağlı bileşenler, yalnız 2+ üyeli olanlar.
 * Grup içi ve gruplar arası sıralama ada göre (kararlı).
 */
export function suspectBrandGroups(brands: readonly Brand[]): Brand[][] {
  const list = [...brands].sort(byName);
  const keys = list.map((brand) => brandKey(brand.name));
  const parent = list.map((_, index) => index);
  const find = (x: number): number => (parent[x] === x ? x : (parent[x] = find(parent[x])));
  for (let i = 0; i < list.length; i += 1) {
    for (let j = i + 1; j < list.length; j += 1) {
      const related = (keys[i] !== '' && keys[i] === keys[j]) || areSimilarKeys(keys[i], keys[j]);
      if (related) parent[find(j)] = find(i);
    }
  }
  const groups = new Map<number, Brand[]>();
  list.forEach((brand, index) => {
    const root = find(index);
    const members = groups.get(root) ?? [];
    members.push(brand);
    groups.set(root, members);
  });
  return [...groups.values()].filter((members) => members.length >= 2).sort((a, b) => byName(a[0], b[0]));
}

const SUPPLIER_FIELDS = ['supplierName', 'phone', 'email', 'address', 'note'] as const;

/** Birleştirmeye giren kumaş alanları (`Fabric` alt kümesi; `catalog.ts`e bağımlılık döngüsü olmasın diye yapısal tip). */
export interface MergeFabricLike {
  id: string;
  category: string;
  brand: string;
  brandId: string | null;
  model: string;
  color: string | null;
  unit: string;
  createdAt: string;
  archivedAt: string | null;
}

export interface BrandMergeInput<F extends MergeFabricLike> {
  brands: readonly Brand[];
  fabrics: readonly F[];
  /** Kalan (doğru yazılışlı) marka. */
  keepId: string;
  /** Kalana katılan markalar (kalan hariç, en az bir). */
  mergeIds: readonly string[];
  /** Arşive alınan ikizlere yazılacak zaman damgası. */
  at: string;
}

export interface BrandMergePlan<F extends MergeFabricLike> {
  /** Kalan markanın yazılacak hâli (boş tedarikçi alanları katılanlardan doldurulmuş). */
  keep: Brand;
  /** Silinecek (katılan) marka kimlikleri; satırlar `deleted` olur. */
  removedBrandIds: string[];
  /** Yazılacak kumaşlar: taşınanlar (`brandId` + `brand`) ve ikiz düşenlerin yenisi (ayrıca `archivedAt`). */
  fabrics: F[];
  /** Önizleme: "N kayıt 'X' markasına taşınacak". */
  moveCount: number;
  /** Önizleme: ikiz düşen kayıtlar, etiket + adet (arşive giden yeni olanlar). */
  twins: { label: string; count: number }[];
}

/** Marka kaydına ait kumaş: bağ kimliği eşitse; bağ yoksa (henüz çekilmemiş) metin, harf farkıyla bile olsa adla eşitse. */
function belongsTo(fabric: MergeFabricLike, brand: Brand): boolean {
  if (fabric.brandId !== null) return fabric.brandId === brand.id;
  return toTurkishLowerCase(fabric.brand.trim()) === toTurkishLowerCase(brand.name.trim());
}

/**
 * Markaları birleştirme planı (§4). Saf: depoya ve ağa dokunmaz; siparişler girdide yok (ad kopyaları değişmez).
 * - Katılan markaların bütün kayıtları kalanın kimliğine ve adına taşınır.
 * - Taşıma sonrası aynı kayıt ikiye düşüyorsa (aynı grup + marka + model + renk + birim, aktif kayıtlar) en eskisi
 *   kalır, daha yeni olan ARŞİVE gider (silinmez; zaten arşivliyse dokunulmaz).
 * - Kalanın boş tedarikçi alanları, katılanların (verilen sırayla) ilk dolusundan doldurulur; çakışmada kalan kazanır.
 * Geçersiz seçimde (`keepId` yok, katılan yok, kalan katılanlar arasında, bilinmeyen kimlik) `null`.
 */
export function planBrandMerge<F extends MergeFabricLike>(input: BrandMergeInput<F>): BrandMergePlan<F> | null {
  const keep = input.brands.find((brand) => brand.id === input.keepId);
  const merged = input.mergeIds.map((id) => input.brands.find((brand) => brand.id === id));
  if (keep === undefined || merged.length === 0 || merged.some((brand) => brand === undefined)) return null;
  const joining = merged as Brand[];
  if (joining.some((brand) => brand.id === keep.id) || new Set(joining.map((brand) => brand.id)).size !== joining.length) return null;

  const filled: Brand = { ...keep };
  for (const field of SUPPLIER_FIELDS) {
    if (filled[field] !== null && filled[field] !== '') continue;
    const donor = joining.find((brand) => brand[field] !== null && brand[field] !== '');
    if (donor !== undefined) filled[field] = donor[field];
  }

  const owners = [keep, ...joining];
  const members = input.fabrics.filter((fabric) => owners.some((brand) => belongsTo(fabric, brand)));
  const moved = new Map<string, F>(members.map((fabric) => [fabric.id, { ...fabric, brandId: keep.id, brand: keep.name }]));

  // İkiz taraması: en eskiden başlayıp aktif kimlikleri topla; aynı kimlikle gelen yeni kayıt arşive gider.
  const identity = (f: MergeFabricLike): string =>
    [f.category, f.brand, f.model, f.color ?? '', f.unit].map((part) => toTurkishLowerCase(part.trim())).join('\u0000');
  const seen = new Set<string>();
  // Kalan markanın kendi kayıtları da `members`ta: taşınanlar onlarla da ikiz olur.
  const sorted = [...moved.values()].sort((a, b) => (a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : a.id < b.id ? -1 : 1));
  const twinCounts = new Map<string, { label: string; count: number }>();
  for (const fabric of sorted) {
    if (fabric.archivedAt !== null) continue;
    const key = identity(fabric);
    if (!seen.has(key)) {
      seen.add(key);
      continue;
    }
    moved.set(fabric.id, { ...fabric, archivedAt: input.at });
    const label = [fabric.brand, fabric.model, fabric.color].filter((part): part is string => part !== null && part !== '').join(' · ');
    const entry = twinCounts.get(key) ?? { label, count: 0 };
    entry.count += 1;
    twinCounts.set(key, entry);
  }

  const changed = [...moved.values()].filter((fabric) => {
    const original = members.find((candidate) => candidate.id === fabric.id)!;
    return fabric.brandId !== original.brandId || fabric.brand !== original.brand || fabric.archivedAt !== original.archivedAt;
  });
  return {
    keep: filled,
    removedBrandIds: joining.map((brand) => brand.id),
    fabrics: changed,
    // Yalnız katılan markaların kayıtları taşınır; kalan markanın kendi kayıtları sayılmaz.
    moveCount: members.filter((fabric) => !belongsTo(fabric, keep) && joining.some((brand) => belongsTo(fabric, brand))).length,
    twins: [...twinCounts.values()],
  };
}

/** Marka seçiliyken model önerileri (§3): o markanın kayıtlarındaki model adları (`category` verilirse yalnız o katalog sekmesinin), tekrarsız, ada göre (arşivliler dahil). */
export function modelSuggestions(fabrics: readonly MergeFabricLike[], brand: Brand | null, category?: string): string[] {
  if (brand === null) return [];
  const names = new Map<string, string>();
  for (const fabric of fabrics) {
    if (!belongsTo(fabric, brand) || (category !== undefined && fabric.category !== category)) continue;
    const model = fabric.model.trim();
    const folded = toTurkishLowerCase(model);
    if (model !== '' && !names.has(folded)) names.set(folded, model);
  }
  return [...names.values()].sort(compareTurkish);
}

/**
 * Marka silinebilir mi (Teslim Revize BF3, sahibi kararı: yalnız boş marka). Markaya bağlı HER katalog kaydı sayılır
 * (arşivliler dahil, `brandFabricCount` ile aynı eşleşme); sıfırsa silinir, değilse "önce kayıtları taşıyın".
 */
export function canDeleteBrand(fabrics: readonly MergeFabricLike[], brand: Brand): boolean {
  return brandFabricCount(fabrics, brand) === 0;
}

/** Markanın kayıt sayısı (grup/arşiv ayrımı yok; arşivliler dahil, birleştirme listesi içindir). */
export function brandFabricCount(fabrics: readonly MergeFabricLike[], brand: Brand): number {
  return fabrics.filter((fabric) => belongsTo(fabric, brand)).length;
}
