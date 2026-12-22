import { create } from 'zustand';

import {
  defaultShopSettings,
  type Fabric,
  type PleatType,
  type ProductVariant,
  type ShopSettings,
} from '@shared/domain/catalog';
import type { Brand } from '@shared/domain/brand';
import type { ContractClause } from '@shared/domain/contractClause';
import type { PliseKind } from '@shared/domain/productOptions';
import type { FabricUnit, ProductType } from '@shared/domain/types';
import { archiveFabricAt, createFabric, editFabric, type FabricInput } from '@shared/domain/catalogWrite';
import type { BrandMergePlan } from '@shared/domain/brand';
import { createBrandNamed, mergeBrandsPlan } from '@shared/domain/brandWrite';
import {
  archiveContractClauseAt,
  archivePleatTypeAt,
  archiveProductVariantAt,
  createContractClause,
  createPleatType,
  createProductVariant,
  editContractClause,
  editPleatType,
  editProductVariant,
  nextFabricAllowance,
  nextQuantityRule,
  writePliseKindPrice,
} from '@shared/domain/catalogSettingsWrite';
import { applyShopInfo } from '@shared/domain/shopInfo';
import { newId } from '@shared/lib/id';
import { guardWrites } from './writeGate';

export type { FabricInput };

interface CatalogStore {
  /** Markalar (Teslim Revize BB): yalnız okunur, sunucudan iner; bu turda ekran yok. */
  brands: Brand[];
  fabrics: Fabric[];
  pleatTypes: PleatType[];
  productVariants: ProductVariant[];
  contractClauses: ContractClause[];
  settings: ShopSettings;

  /**
   * Yeni marka (Teslim Revize BC, tablette yalnız adla hızlı ekleme). Aynı ad "zaten var" ise (`brandKey`) yenisi
   * açılmaz, mevcut markanın id'si döner. Boş adda `null`.
   */
  addBrand: (name: string, at?: string) => string | null;
  /**
   * Markaları birleştirir (§4): katılanların kayıtları kalana taşınır, ikiz düşenin yenisi arşive gider, katılan
   * markalar silinir (tombstone), kalanın boş tedarikçi alanları dolar. Tek `set`: persister tek farkla yazar.
   * Geçersiz seçimde `null`; yoksa uygulanan plan.
   */
  mergeBrands: (keepId: string, mergeIds: readonly string[], at?: string) => BrandMergePlan<Fabric> | null;

  /**
   * Kumaş ekler (Fiyat contract §4c). Marka ve model zorunlu: kırpma sonrası
   * biri boşsa kumaş OLUŞTURULMAZ, `null` döner. Renk boşsa `null`. Birim
   * fiyat girildiyse `priceUpdatedAt` damgalanır. Yeni kumaşın id'sini döner.
   */
  addFabric: (input: FabricInput, at?: string) => string | null;
  /**
   * Kumaşı günceller. Birim fiyat değiştiyse `priceUpdatedAt` yenilenir; fiyat
   * dışı alanlar değişirse yenilenmez. Katalogdaki değişiklik mevcut katmanların
   * kopyalanmış birim fiyatına dokunmaz (F5), ad düzeltmesi ise referansla
   * okunduğu için hepsine yansır. Marka/model boşsa ya da kumaş yoksa `false`.
   */
  updateFabric: (id: string, input: FabricInput, at?: string) => boolean;
  /** Arşive alır (F7, silme değil). Zaten arşivliyse damga değişmez. Kumaş yoksa `false`. */
  archiveFabric: (id: string, at?: string) => boolean;
  /** Kumaşın "son kullanıldı" damgasını yazar (`recentFabrics` bundan sıralanır). */
  markFabricUsed: (id: string, at?: string) => void;

  /** Pile türü ekler (F9); geçersizse (`validatePleatType`) `null`. Sıra ekleme sırası. */
  addPleatType: (name: string, ratioInput: string) => string | null;
  /** Pile türünü günceller; geçersizse ya da yoksa `false`. Sıra değişmez. */
  updatePleatType: (id: string, name: string, ratioInput: string) => boolean;
  archivePleatType: (id: string, at?: string) => boolean;

  /**
   * Perde türü ekler (Teslim Revize V2, AG): ad zorunlu, fiyat (TL / birim) metin, boş olabilir; birim verilmezse m². Geçersizse
   * (`validateProductVariant`) `null`. Sıra, arşivliler dahil en büyük sıra + 1 (aynı ürün tipinde değil, tek sıra).
   */
  addProductVariant: (productType: ProductType, name: string, priceText: string, unit?: FabricUnit) => string | null;
  /** Türü günceller; geçersizse ya da yoksa `false`. Sıra ve ürün tipi değişmez. Tür fiyatı değişse mevcut satırların kopyalanmış fiyatı değişmez (F5). */
  updateProductVariant: (id: string, name: string, priceText: string, unit?: FabricUnit) => boolean;
  /** Arşive alır (silme değil; kullanan satır adını göstermeye devam eder). Zaten arşivliyse damga değişmez. Tür yoksa `false`. */
  archiveProductVariant: (id: string, at?: string) => boolean;
  /**
   * Plise türünün birim ve tutarını yazar (Teslim Revize AN/12): tür listesi koddan gelir, satır perdeci ilk kez birim/tutar
   * girince oluşur (`optionKey` = tür, ad = etiket), sonra aynı satır güncellenir. Tutar `parseNum`dan geçer, boş = ücretsiz;
   * ayrıştırılamayan metin kaydedilmez (`ok: false`). Hiçbir şey değişmiyorsa (ya da satır yokken birim m², tutar boş) yazım yok.
   */
  setPliseKindPrice: (kind: PliseKind, priceText: string, unit: FabricUnit) => { ok: true } | { ok: false; error: string };

  /**
   * Sözleşme maddesi ekler (Sözleşme + İmza S-c). Metin kırpılır; boşsa
   * saklanmaz, `null` döner. Sona eklenir (arşivliler dahil en büyük sıra + 1).
   */
  addContractClause: (text: string) => string | null;
  /** Madde metnini günceller (kırpılır). Boş metin ya da bilinmeyen madde: `false`. Sıra değişmez. */
  updateContractClause: (id: string, text: string) => boolean;
  /** Arşive alır (silme değil); numaralar canlı listeden türediği için sonrakiler kayar. */
  removeContractClause: (id: string, at?: string) => boolean;

  /** Kumaş payı, santim (F10). `null` = girilmedi; negatif reddedilir (`false`). Mevcut katmanlara dokunmaz (F4). */
  setFabricAllowance: (cm: number | null) => boolean;

  /**
   * Miktar kuralları (Teslim Revize V1): her biri `null` (kural yok) ya da `> 0`. Sıfır, negatif ve sonlu
   * olmayan değer reddedilir (`false`), ayar değişmez. Mevcut katmanlara dokunmaz (F4).
   */
  setMinPliseM2: (value: number | null) => boolean;
  setMinMechanicalM2: (value: number | null) => boolean;
  setQuantityRoundStep: (value: number | null) => boolean;
  /** Kurdele aralığı (cm, Revize AI): aynı kural, `null` boşaltır; yalnız çizimi etkiler. */
  setRibbonSpacingCm: (value: number | null) => boolean;
  /**
   * Teslim bildirimi günü (Teslim Revize AK): `null` ayarı kaldırır (bildirim kurulmaz); girilirse tam sayı ve `>= 0`
   * (`0` geçerli: teslim günü). Geçersiz değer reddedilir (`false`), aynı değer no-op.
   */
  setDeliveryReminderDays: (value: number | null) => boolean;

  /**
   * Firma bilgisi (PDF Belge B-a): üç alan kırpılır, boş → `null`. Pay ayarına
   * dokunmaz. Hiçbir alan zorunlu değil (zorunluluk belgede, B-f). `logo`
   * (Logo contract): verilmezse mevcut logo kalır; `null` kaldırır; PNG data
   * URI değilse (`isLogoDataUri`) saklanmaz, `null` sayılır.
   */
  setShopInfo: (info: {
    name: string;
    address: string;
    phone: string;
    logo?: string | null;
    taxOffice?: string;
    taxNumber?: string;
  }) => void;

  /** Açılışta ve geri yüklemeden sonra veritabanından yüklenen katalog. Kullanıcı eylemi değil: yazım üretmez. */
  hydrateCatalog: (catalog: {
    brands: Brand[];
    fabrics: Fabric[];
    pleatTypes: PleatType[];
    productVariants: ProductVariant[];
    contractClauses: ContractClause[];
    settings: ShopSettings;
  }) => void;
}

const now = () => new Date().toISOString();

type QuantityRuleKey = 'minPliseM2' | 'minMechanicalM2' | 'quantityRoundStep' | 'ribbonSpacingCm';

/** Miktar kuralı yazıcısı (V1): `null` kuralı kaldırır, sıfır/negatif/sonlu olmayan reddedilir. Aynı değer no-op. */
function setRule(
  set: (partial: { settings: ShopSettings }) => void,
  get: () => CatalogStore,
  key: QuantityRuleKey,
  value: number | null
): boolean {
  const result = nextQuantityRule(get().settings[key], value);
  if (!result.ok) return false;
  if (result.changed) set({ settings: { ...get().settings, [key]: result.value } });
  return true;
}

export const useCatalogStore = create<CatalogStore>((set, get) =>
  guardWrites<CatalogStore>(
    {
  brands: [],
  fabrics: [],
  pleatTypes: [],
  productVariants: [],
  contractClauses: [],
  settings: defaultShopSettings(),

  addBrand: (name, at = now()) => {
    const result = createBrandNamed(name, get().brands, at, newId());
    if (result.ok) {
      set((state) => ({ brands: [...state.brands, result.brand] }));
      return result.brand.id;
    }
    return result.reason === 'exists' && result.existing !== undefined ? result.existing.id : null;
  },

  mergeBrands: (keepId, mergeIds, at = now()) => {
    const plan = mergeBrandsPlan(get().brands, get().fabrics, keepId, mergeIds, at);
    if (plan === null) return null;
    const removed = new Set(plan.removedBrandIds);
    const changed = new Map(plan.fabrics.map((fabric) => [fabric.id, fabric]));
    set((state) => ({
      brands: state.brands.filter((brand) => !removed.has(brand.id)).map((brand) => (brand.id === plan.keep.id ? plan.keep : brand)),
      fabrics: state.fabrics.map((fabric) => changed.get(fabric.id) ?? fabric),
    }));
    return plan;
  },

  addFabric: (input, at = now()) => {
    const result = createFabric(input, get().fabrics, at, newId());
    if (!result.ok) return null; // boş marka/model ya da aynı kayıt zaten var (Fiyat Düzeltme D3)
    set((state) => ({ fabrics: [...state.fabrics, result.fabric] }));
    return result.fabric.id;
  },

  updateFabric: (id, input, at = now()) => {
    const current = get().fabrics.find((fabric) => fabric.id === id);
    if (current === undefined) return false;
    const result = editFabric(current, input, get().fabrics, at);
    if (!result.ok) return false;
    set((state) => ({ fabrics: state.fabrics.map((fabric) => (fabric.id === id ? result.fabric : fabric)) }));
    return true;
  },

  archiveFabric: (id, at = now()) => {
    const target = get().fabrics.find((fabric) => fabric.id === id);
    if (target === undefined) return false;
    if (target.archivedAt !== null) return true;
    const archived = archiveFabricAt(target, at);
    set((state) => ({ fabrics: state.fabrics.map((fabric) => (fabric.id === id ? archived : fabric)) }));
    return true;
  },

  markFabricUsed: (id, at = now()) => {
    if (!get().fabrics.some((fabric) => fabric.id === id)) return;
    set((state) => ({
      fabrics: state.fabrics.map((fabric) => (fabric.id === id ? { ...fabric, lastUsedAt: at } : fabric)),
    }));
  },

  addPleatType: (name, ratioInput) => {
    const result = createPleatType(name, ratioInput, get().pleatTypes, newId());
    if (!result.ok) return null;
    set((state) => ({ pleatTypes: [...state.pleatTypes, result.pleat] }));
    return result.pleat.id;
  },

  updatePleatType: (id, name, ratioInput) => {
    const target = get().pleatTypes.find((pleat) => pleat.id === id);
    if (target === undefined) return false;
    const result = editPleatType(target, name, ratioInput, get().pleatTypes);
    if (!result.ok) return false;
    set((state) => ({ pleatTypes: state.pleatTypes.map((pleat) => (pleat.id === id ? result.pleat : pleat)) }));
    return true;
  },

  archivePleatType: (id, at = now()) => {
    const target = get().pleatTypes.find((pleat) => pleat.id === id);
    if (target === undefined) return false;
    if (target.archivedAt !== null) return true;
    const archived = archivePleatTypeAt(target, at);
    set((state) => ({ pleatTypes: state.pleatTypes.map((pleat) => (pleat.id === id ? archived : pleat)) }));
    return true;
  },

  addProductVariant: (productType, name, priceText, unit = 'm2') => {
    const result = createProductVariant(productType, name, priceText, unit, get().productVariants, newId());
    if (!result.ok) return null;
    set((state) => ({ productVariants: [...state.productVariants, result.variant] }));
    return result.variant.id;
  },

  updateProductVariant: (id, name, priceText, unit) => {
    const target = get().productVariants.find((variant) => variant.id === id);
    if (target === undefined) return false;
    const result = editProductVariant(target, name, priceText, unit, get().productVariants);
    if (!result.ok) return false;
    if (result.variant === target) return true;
    set((state) => ({
      productVariants: state.productVariants.map((variant) => (variant.id === id ? result.variant : variant)),
    }));
    return true;
  },

  setPliseKindPrice: (kind, priceText, unit) => {
    const result = writePliseKindPrice(kind, priceText, unit, get().productVariants, newId());
    if (!result.ok) return { ok: false, error: result.error };
    if (result.change === 'create') {
      set((state) => ({ productVariants: [...state.productVariants, result.variant] }));
    } else if (result.change === 'update') {
      set((state) => ({
        productVariants: state.productVariants.map((variant) => (variant.id === result.variant.id ? result.variant : variant)),
      }));
    }
    return { ok: true };
  },

  archiveProductVariant: (id, at = now()) => {
    const target = get().productVariants.find((variant) => variant.id === id);
    if (target === undefined) return false;
    if (target.archivedAt !== null) return true;
    const archived = archiveProductVariantAt(target, at);
    set((state) => ({ productVariants: state.productVariants.map((variant) => (variant.id === id ? archived : variant)) }));
    return true;
  },

  addContractClause: (text) => {
    const result = createContractClause(text, get().contractClauses, newId());
    if (!result.ok) return null;
    set((state) => ({ contractClauses: [...state.contractClauses, result.clause] }));
    return result.clause.id;
  },

  updateContractClause: (id, text) => {
    const target = get().contractClauses.find((clause) => clause.id === id);
    if (target === undefined) return false;
    const result = editContractClause(target, text);
    if (!result.ok) return false;
    set((state) => ({ contractClauses: state.contractClauses.map((clause) => (clause.id === id ? result.clause : clause)) }));
    return true;
  },

  removeContractClause: (id, at = now()) => {
    const target = get().contractClauses.find((clause) => clause.id === id);
    if (target === undefined) return false;
    if (target.archivedAt !== null) return true;
    const archived = archiveContractClauseAt(target, at);
    set((state) => ({ contractClauses: state.contractClauses.map((clause) => (clause.id === id ? archived : clause)) }));
    return true;
  },

  setFabricAllowance: (cm) => {
    const result = nextFabricAllowance(get().settings.fabricAllowanceCm, cm);
    if (!result.ok) return false;
    if (result.changed) set({ settings: { ...get().settings, fabricAllowanceCm: result.value } });
    return true;
  },

  setMinPliseM2: (value) => setRule(set, get, 'minPliseM2', value),
  setMinMechanicalM2: (value) => setRule(set, get, 'minMechanicalM2', value),
  setQuantityRoundStep: (value) => setRule(set, get, 'quantityRoundStep', value),
  setRibbonSpacingCm: (value) => setRule(set, get, 'ribbonSpacingCm', value),
  setDeliveryReminderDays: (value) => {
    if (value !== null && (!Number.isInteger(value) || value < 0)) return false;
    const settings = get().settings;
    if (settings.deliveryReminderDays === value) return true;
    set({ settings: { ...settings, deliveryReminderDays: value } });
    return true;
  },

  setShopInfo: (info) => {
    const next = applyShopInfo(get().settings, info);
    if (next === null) return;
    set({ settings: next });
  },

  hydrateCatalog: ({ brands, fabrics, pleatTypes, productVariants, contractClauses, settings }) =>
    set({ brands, fabrics, pleatTypes, productVariants, contractClauses, settings }),
},
    {
      allow: ['hydrateCatalog'],
      fallbacks: {
        addBrand: null,
        mergeBrands: null,
        addFabric: null,
        updateFabric: false,
        archiveFabric: false,
        addPleatType: null,
        updatePleatType: false,
        archivePleatType: false,
        addProductVariant: null,
        updateProductVariant: false,
        archiveProductVariant: false,
        setPliseKindPrice: { ok: false, error: 'Hesap salt okunur modda.' },
        addContractClause: null,
        updateContractClause: false,
        removeContractClause: false,
        setFabricAllowance: false,
        setQuantityRoundStep: false,
        setRibbonSpacingCm: false,
        setDeliveryReminderDays: false,
      },
    },
  ),
);
