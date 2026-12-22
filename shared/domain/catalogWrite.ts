import { findDuplicateFabric, type CatalogCategory, type Fabric } from './catalog';
import type { FabricUnit } from './types';
import { normalizeOptionalText } from '../lib/text';

/**
 * Katalog kaydı yazım kuralları (Web D8 §3): tablet `catalogStore` ve web paneli aynı saf fonksiyonlardan geçer.
 * Saf: saat ve kimlik dışarıdan gelir, depo/ağ yok. Sonuç ayrımlıdır; arayüz doğru metni seçer.
 */

/** Kayıt formunun işlenmiş girdisi: metinler ham, birim fiyat `parseMoney`den geçmiş (`null` = girilmedi). */
export interface FabricInput {
  category: CatalogCategory;
  brand: string;
  model: string;
  color: string;
  unit: FabricUnit;
  unitPrice: number | null;
  /**
   * Seçilen/yeni açılan marka kaydı (Teslim Revize BC). Verilmezse (`undefined`) eski davranış: yeni kayıtta `null`
   * (sunucu tetiği metinden bağlar), düzenlemede marka metni değişmediyse mevcut bağ korunur, değiştiyse `null`.
   */
  brandId?: string | null;
}

export type FabricWriteResult =
  | { ok: true; fabric: Fabric }
  | { ok: false; reason: 'empty' | 'duplicate' };

/** Kırpılmış marka/model (biri boşsa `null`) ve boş renk → `null` olan ortak girdi hazırlığı. */
function cleanInput(input: FabricInput): { brand: string; model: string; color: string | null } | null {
  const brand = input.brand.trim();
  const model = input.model.trim();
  if (brand === '' || model === '') return null;
  return { brand, model, color: normalizeOptionalText(input.color) };
}

/**
 * Yeni kayıt (Fiyat §4c). Marka ve model zorunlu (kırpma sonrası); renk boşsa `null`. Aynı grup + marka + model +
 * renk + birim aktif kayıtlar arasında varsa reddedilir (Fiyat Düzeltme D3). Birim fiyat girildiyse
 * `priceUpdatedAt` damgalanır.
 */
export function createFabric(input: FabricInput, existing: readonly Fabric[], at: string, id: string): FabricWriteResult {
  const clean = cleanInput(input);
  if (clean === null) return { ok: false, reason: 'empty' };
  const identity = { category: input.category, brand: clean.brand, model: clean.model, color: clean.color, unit: input.unit };
  if (findDuplicateFabric(existing, identity) !== undefined) return { ok: false, reason: 'duplicate' };
  return {
    ok: true,
    fabric: {
      id,
      ...identity,
      brandId: input.brandId ?? null, // verilmezse sunucu tetiği marka metninden bağlar (Teslim Revize BB)
      unitPrice: input.unitPrice,
      priceUpdatedAt: input.unitPrice === null ? null : at,
      lastUsedAt: null,
      createdAt: at,
      archivedAt: null,
    },
  };
}

/**
 * Düzenleme: alanlar girdiden gelir, `lastUsedAt`/`createdAt`/`archivedAt` korunur. Birim fiyat değiştiyse
 * `priceUpdatedAt` yenilenir, değişmediyse eski değer kalır. Mükerrer denetiminde kaydın kendisi çakışma değildir.
 */
export function editFabric(fabric: Fabric, input: FabricInput, existing: readonly Fabric[], at: string): FabricWriteResult {
  const clean = cleanInput(input);
  if (clean === null) return { ok: false, reason: 'empty' };
  const identity = { category: input.category, brand: clean.brand, model: clean.model, color: clean.color, unit: input.unit };
  if (findDuplicateFabric(existing, identity, fabric.id) !== undefined) return { ok: false, reason: 'duplicate' };
  return {
    ok: true,
    fabric: {
      ...fabric,
      ...identity,
      // Marka metni değiştiyse eski bağ geçersiz: sunucu yeni metinden yeniden bağlar.
      brandId: input.brandId !== undefined ? input.brandId : clean.brand === fabric.brand ? fabric.brandId : null,
      unitPrice: input.unitPrice,
      priceUpdatedAt: input.unitPrice === fabric.unitPrice ? fabric.priceUpdatedAt : at,
    },
  };
}

/** Arşive alır (silme değil). Zaten arşivliyse aynı kayıt döner, damga değişmez (idempotent). */
export function archiveFabricAt(fabric: Fabric, at: string): Fabric {
  return fabric.archivedAt !== null ? fabric : { ...fabric, archivedAt: at };
}
