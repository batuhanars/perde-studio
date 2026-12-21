import {
  findPliseKindVariant,
  validatePleatType,
  validateProductVariant,
  type PleatType,
  type ProductVariant,
} from './catalog';
import type { ContractClause } from './contractClause';
import { OPTION_LABELS, type PliseKind } from './productOptions';
import type { FabricUnit, ProductType } from './types';

/**
 * Ayar kayıtlarının yazım kuralları (Web D10b §2): pile türü, ürün türü (variant), sözleşme maddesi ve sayı ayarları.
 * Tablet `catalogStore` ve web paneli aynı saf fonksiyonlardan geçer. Saf: saat ve kimlik dışarıdan gelir, depo/ağ
 * yok. Sonuç ayrımlıdır (`ok: false` + `reason` + doğrulayıcının metni); arayüz doğru metni seçer.
 */

/** Doğrulama hatası: `invalid` girdi geçersiz (metin `error`de), `missing` düzenlenecek kayıt yok. */
export interface WriteFailure {
  ok: false;
  reason: 'invalid' | 'missing';
  error: string;
}

/** Sıra: arşivliler dahil en büyük mevcut sıra + 1, boşluk doldurulmaz (`nextOrderNumber` deseni). */
export function nextSortIndex(records: readonly { sortIndex: number }[]): number {
  return records.reduce((highest, record) => Math.max(highest, record.sortIndex), -1) + 1;
}

function invalid(error: string): WriteFailure {
  return { ok: false, reason: 'invalid', error };
}

// ---------------------------------------------------------------- pile türü

export type PleatWriteResult = { ok: true; pleat: PleatType } | WriteFailure;

/** Yeni pile türü (F9): ad + katsayı `validatePleatType`dan geçer; sıra = en büyük + 1. */
export function createPleatType(name: string, ratioInput: string, existing: readonly PleatType[], id: string): PleatWriteResult {
  const result = validatePleatType(name, ratioInput, existing);
  if (!result.ok) return invalid(result.error);
  return { ok: true, pleat: { id, sortIndex: nextSortIndex(existing), name: result.name, ratio: result.ratio, archivedAt: null } };
}

/** Düzenleme: ad + katsayı değişir, sıra ve arşiv damgası korunur. Kayıt kendi adıyla çakışmaz. */
export function editPleatType(pleat: PleatType, name: string, ratioInput: string, existing: readonly PleatType[]): PleatWriteResult {
  const result = validatePleatType(name, ratioInput, existing, pleat.id);
  if (!result.ok) return invalid(result.error);
  return { ok: true, pleat: { ...pleat, name: result.name, ratio: result.ratio } };
}

/** Arşive alır (silme değil). Zaten arşivliyse aynı kayıt döner, damga değişmez (idempotent). */
export function archivePleatTypeAt(pleat: PleatType, at: string): PleatType {
  return pleat.archivedAt !== null ? pleat : { ...pleat, archivedAt: at };
}

// ---------------------------------------------------------------- ürün türü

export type VariantWriteResult = { ok: true; variant: ProductVariant } | WriteFailure;

/** Yeni tür (AG): ad zorunlu, tutar metni boş olabilir (`null` = ücretsiz), birim verilmezse m². */
export function createProductVariant(
  productType: ProductType,
  name: string,
  priceText: string,
  unit: FabricUnit,
  existing: readonly ProductVariant[],
  id: string
): VariantWriteResult {
  const result = validateProductVariant(name, priceText, productType, existing, undefined, unit);
  if (!result.ok) return invalid(result.error);
  return {
    ok: true,
    variant: { id, productType, sortIndex: nextSortIndex(existing), name: result.name, unit: result.unit, unitPrice: result.unitPrice, optionKey: null, archivedAt: null },
  };
}

/**
 * Düzenleme: ad, birim, tutar değişir; sıra ve ürün tipi değişmez. Hiçbir şey değişmiyorsa aynı kayıt (aynı referans)
 * döner, çağıran yazmaz. `unit` verilmezse kaydın birimi korunur.
 */
export function editProductVariant(
  variant: ProductVariant,
  name: string,
  priceText: string,
  unit: FabricUnit | undefined,
  existing: readonly ProductVariant[]
): VariantWriteResult {
  const result = validateProductVariant(name, priceText, variant.productType, existing, variant.id, unit ?? variant.unit);
  if (!result.ok) return invalid(result.error);
  if (result.name === variant.name && result.unit === variant.unit && result.unitPrice === variant.unitPrice) return { ok: true, variant };
  return { ok: true, variant: { ...variant, name: result.name, unit: result.unit, unitPrice: result.unitPrice } };
}

/** Plise türü yazımı: `none` hiçbir şey yazılmaz, `create` satır ilk kez oluşur, `update` mevcut satır değişir. */
export type PliseKindWriteResult =
  | { ok: true; change: 'none' }
  | { ok: true; change: 'create' | 'update'; variant: ProductVariant; previous: ProductVariant | null }
  | WriteFailure;

/**
 * Plise türünün birim ve tutarı (AN/12): tür listesi koddan gelir, satır perdeci ilk kez birim/tutar girince oluşur
 * (`optionKey` = tür, ad = etiket), sonra aynı satır güncellenir. Satır yokken birim m² ve tutar boşsa satır
 * oluşturulmaz; değişen bir şey yoksa yazım yok.
 */
export function writePliseKindPrice(
  kind: PliseKind,
  priceText: string,
  unit: FabricUnit,
  existing: readonly ProductVariant[],
  id: string
): PliseKindWriteResult {
  const current = findPliseKindVariant(existing, kind);
  const result = validateProductVariant(OPTION_LABELS.pliseKind[kind], priceText, 'plise', existing, current?.id, unit);
  if (!result.ok) return invalid(result.error);
  if (current === undefined) {
    if (result.unitPrice === null && result.unit === 'm2') return { ok: true, change: 'none' };
    const variant: ProductVariant = {
      id,
      productType: 'plise',
      sortIndex: nextSortIndex(existing),
      name: result.name,
      unit: result.unit,
      unitPrice: result.unitPrice,
      optionKey: kind,
      archivedAt: null,
    };
    return { ok: true, change: 'create', variant, previous: null };
  }
  if (current.unit === result.unit && current.unitPrice === result.unitPrice) return { ok: true, change: 'none' };
  return { ok: true, change: 'update', variant: { ...current, unit: result.unit, unitPrice: result.unitPrice }, previous: current };
}

/** Türü arşive alır (silme değil; kullanan satır adını göstermeye devam eder). Idempotent. */
export function archiveProductVariantAt(variant: ProductVariant, at: string): ProductVariant {
  return variant.archivedAt !== null ? variant : { ...variant, archivedAt: at };
}

// ---------------------------------------------------------------- sözleşme maddesi

export type ClauseWriteResult = { ok: true; clause: ContractClause } | WriteFailure;

const EMPTY_CLAUSE_ERROR = 'Madde metni boş olamaz.';

/** Yeni madde (S-c): metin kırpılır, boşsa saklanmaz; sona eklenir (arşivliler dahil en büyük sıra + 1). */
export function createContractClause(text: string, existing: readonly ContractClause[], id: string): ClauseWriteResult {
  const trimmed = text.trim();
  if (trimmed === '') return invalid(EMPTY_CLAUSE_ERROR);
  return { ok: true, clause: { id, sortIndex: nextSortIndex(existing), text: trimmed, archivedAt: null } };
}

/** Madde metnini değiştirir (kırpılır); boş metin reddedilir, sıra değişmez. */
export function editContractClause(clause: ContractClause, text: string): ClauseWriteResult {
  const trimmed = text.trim();
  if (trimmed === '') return invalid(EMPTY_CLAUSE_ERROR);
  return { ok: true, clause: { ...clause, text: trimmed } };
}

/** Arşive alır (silme değil); numaralar canlı listeden türediği için sonrakiler kayar. Idempotent. */
export function archiveContractClauseAt(clause: ContractClause, at: string): ContractClause {
  return clause.archivedAt !== null ? clause : { ...clause, archivedAt: at };
}

// ---------------------------------------------------------------- sayı ayarları

/** Sayı ayarı sonucu: `changed` false ise yazım yok (aynı değer). Geçersiz değer reddedilir. */
export type NumberSettingResult = { ok: true; value: number | null; changed: boolean } | { ok: false; reason: 'invalid' };

function nextNumberSetting(current: number | null, value: number | null, accepts: (n: number) => boolean): NumberSettingResult {
  if (value !== null && (!Number.isFinite(value) || !accepts(value))) return { ok: false, reason: 'invalid' };
  return { ok: true, value, changed: current !== value };
}

/** Kumaş payı (F10): `null` ya da `>= 0` (0 geçerli pay). */
export function nextFabricAllowance(current: number | null, value: number | null): NumberSettingResult {
  return nextNumberSetting(current, value, (n) => n >= 0);
}

/** Miktar kuralı ve kurdele aralığı (V1, AI): `null` kuralı kaldırır, sıfır/negatif reddedilir. */
export function nextQuantityRule(current: number | null, value: number | null): NumberSettingResult {
  return nextNumberSetting(current, value, (n) => n > 0);
}
