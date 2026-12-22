import { normalizeOptionalText } from '../lib/text';
import { findExistingBrand, findSimilarBrands, planBrandMerge, type Brand, type BrandMergePlan } from './brand';
import type { Fabric } from './catalog';

/**
 * Marka yazım kuralları (Teslim Revize BC): tablet `catalogStore` ve web paneli aynı saf fonksiyonlardan geçer.
 * Saf: saat ve kimlik dışarıdan gelir, depo/ağ yok.
 */

/** Marka formunun ham girdisi (panel). Boş metin `null`a çevrilir. */
export interface BrandInput {
  name: string;
  supplierName: string;
  phone: string;
  email: string;
  address: string;
  note: string;
}

export type BrandWriteError = 'empty' | 'exists' | 'email';

export type BrandWriteResult<T> = ({ ok: true; similar: Brand[] } & T) | { ok: false; reason: BrandWriteError; existing?: Brand };

/** Yeni marka satırı yalnız adla (tablet hızlı ekleme; tedarikçi alanları boş). */
export function createBrandNamed(name: string, existing: readonly Brand[], at: string, id: string): BrandWriteResult<{ brand: Brand }> {
  const clean = name.trim();
  if (clean === '') return { ok: false, reason: 'empty' };
  const same = findExistingBrand(existing, clean);
  if (same !== undefined) return { ok: false, reason: 'exists', existing: same };
  const brand: Brand = { id, name: clean, supplierName: null, phone: null, email: null, address: null, note: null, createdAt: at, archivedAt: null };
  return { ok: true, brand, similar: findSimilarBrands(existing, clean) };
}

/**
 * Yeni marka (panel "Yeni Marka", Teslim Revize BF2): ad zorunlu, tedarikçi alanları isteğe bağlı. Aynı katlanmış ad
 * (`brand_key` eşleşmesi dahil) varsa "zaten var" ve kayıt yok; benzer ad `similar` ile uyarı olarak döner, kayıt
 * yapılır. Kayıtsız marka geçerlidir (kayıt sayısı 0).
 */
export function createBrand(input: BrandInput, existing: readonly Brand[], at: string, id: string): BrandWriteResult<{ brand: Brand }> {
  const name = input.name.trim();
  if (name === '') return { ok: false, reason: 'empty' };
  if (emailError(input.email)) return { ok: false, reason: 'email' };
  const same = findExistingBrand(existing, name);
  if (same !== undefined) return { ok: false, reason: 'exists', existing: same };
  const brand: Brand = {
    id,
    name,
    supplierName: normalizeOptionalText(input.supplierName),
    phone: normalizeOptionalText(input.phone),
    email: normalizeOptionalText(input.email),
    address: normalizeOptionalText(input.address),
    note: normalizeOptionalText(input.note),
    createdAt: at,
    archivedAt: null,
  };
  return { ok: true, brand, similar: findSimilarBrands(existing, name) };
}

/** E-posta varsa `@` içermeli (başka uydurma kural yok). */
export function emailError(email: string): boolean {
  const clean = email.trim();
  return clean !== '' && !clean.includes('@');
}

/**
 * Marka bilgilerini düzenler (panel). Ad başka bir markayla "zaten var" ise reddedilir (birleştirmek için
 * Markaları Birleştir). Benzer ad uyarı olarak döner, kayıt yapılır. Ad değiştiyse o markanın bütün kayıtlarının
 * `brand` metni de yeni ada çekilir (`fabrics`: aynı yazım işleminde gönderilecek satırlar).
 */
export function editBrand(
  brand: Brand,
  input: BrandInput,
  brands: readonly Brand[],
  fabrics: readonly Fabric[],
): BrandWriteResult<{ brand: Brand; fabrics: Fabric[] }> {
  const name = input.name.trim();
  if (name === '') return { ok: false, reason: 'empty' };
  if (emailError(input.email)) return { ok: false, reason: 'email' };
  const others = brands.filter((candidate) => candidate.id !== brand.id);
  const same = findExistingBrand(others, name);
  if (same !== undefined) return { ok: false, reason: 'exists', existing: same };
  const next: Brand = {
    ...brand,
    name,
    supplierName: normalizeOptionalText(input.supplierName),
    phone: normalizeOptionalText(input.phone),
    email: normalizeOptionalText(input.email),
    address: normalizeOptionalText(input.address),
    note: normalizeOptionalText(input.note),
  };
  const rewritten = name === brand.name ? [] : fabrics.filter((fabric) => fabric.brandId === brand.id && fabric.brand !== name).map((fabric) => ({ ...fabric, brand: name }));
  return { ok: true, brand: next, fabrics: rewritten, similar: name === brand.name ? [] : findSimilarBrands(others, name) };
}

/** Formdaki marka seçiminin sonucu: mevcut marka ya da yeni açılacak ad. */
export type BrandResolution = { kind: 'existing'; brand: Brand } | { kind: 'new'; name: string };

/**
 * Kaydet anında marka kararı (§2.5). Listeden seçilen marka (`pickedId`) metinle hâlâ uyuşuyorsa o; uyuşmuyorsa
 * ("zaten var" eşleşmesi dahil) metne göre mevcut marka; hiçbiri yoksa yeni marka. Metin boşsa `null`.
 */
export function resolveBrandChoice(brands: readonly Brand[], text: string, pickedId: string | null): BrandResolution | null {
  const name = text.trim();
  if (name === '') return null;
  const exact = findExistingBrand(brands, name);
  if (exact !== undefined) {
    const picked = pickedId === null ? undefined : brands.find((brand) => brand.id === pickedId);
    return { kind: 'existing', brand: picked !== undefined && findExistingBrand([picked], name) !== undefined ? picked : exact };
  }
  return { kind: 'new', name };
}

/** Markaları birleştir (§4): planı kurar; geçersiz seçimde `null`. Siparişler girdide yok, dokunulmaz. */
export function mergeBrandsPlan(
  brands: readonly Brand[],
  fabrics: readonly Fabric[],
  keepId: string,
  mergeIds: readonly string[],
  at: string,
): BrandMergePlan<Fabric> | null {
  return planBrandMerge({ brands, fabrics, keepId, mergeIds, at });
}
