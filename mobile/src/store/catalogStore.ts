import { create } from 'zustand';

import {
  defaultShopSettings,
  findDuplicateFabric,
  findPliseKindVariant,
  isLogoDataUri,
  validatePleatType,
  validateProductVariant,
  type CatalogCategory,
  type Fabric,
  type PleatType,
  type ProductVariant,
  type ShopSettings,
} from '@shared/domain/catalog';
import type { ContractClause } from '@shared/domain/contractClause';
import { OPTION_LABELS, type PliseKind } from '@shared/domain/productOptions';
import type { FabricUnit, ProductType } from '@shared/domain/types';
import { newId } from '@shared/lib/id';
import { normalizeOptionalText } from '@shared/lib/text';
import { guardWrites } from './writeGate';

/** Kumaş formunun işlenmiş girdisi: metinler ham, birim fiyat `parseNum`dan geçmiş (`null` = girilmedi). */
export interface FabricInput {
  category: CatalogCategory;
  brand: string;
  model: string;
  color: string;
  unit: FabricUnit;
  unitPrice: number | null;
}

interface CatalogStore {
  fabrics: Fabric[];
  pleatTypes: PleatType[];
  productVariants: ProductVariant[];
  contractClauses: ContractClause[];
  settings: ShopSettings;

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
  if (value !== null && (!Number.isFinite(value) || value <= 0)) return false;
  const settings = get().settings;
  if (settings[key] === value) return true;
  set({ settings: { ...settings, [key]: value } });
  return true;
}

export const useCatalogStore = create<CatalogStore>((set, get) =>
  guardWrites<CatalogStore>(
    {
  fabrics: [],
  pleatTypes: [],
  productVariants: [],
  contractClauses: [],
  settings: defaultShopSettings(),

  addFabric: (input, at = now()) => {
    const brand = input.brand.trim();
    const model = input.model.trim();
    if (brand === '' || model === '') return null;
    if (findDuplicateFabric(get().fabrics, { category: input.category, brand, model, color: normalizeOptionalText(input.color), unit: input.unit }) !== undefined) {
      return null; // aynı kumaş zaten var (Fiyat Düzeltme D3)
    }

    const id = newId();
    const fabric: Fabric = {
      id,
      category: input.category,
      brand,
      model,
      color: normalizeOptionalText(input.color),
      unit: input.unit,
      unitPrice: input.unitPrice,
      priceUpdatedAt: input.unitPrice === null ? null : at,
      lastUsedAt: null,
      createdAt: at,
      archivedAt: null,
    };
    set((state) => ({ fabrics: [...state.fabrics, fabric] }));
    return id;
  },

  updateFabric: (id, input, at = now()) => {
    const brand = input.brand.trim();
    const model = input.model.trim();
    if (brand === '' || model === '') return false;
    if (!get().fabrics.some((fabric) => fabric.id === id)) return false;
    if (findDuplicateFabric(get().fabrics, { category: input.category, brand, model, color: normalizeOptionalText(input.color), unit: input.unit }, id) !== undefined) {
      return false; // aynı kumaş zaten var (Fiyat Düzeltme D3)
    }

    set((state) => ({
      fabrics: state.fabrics.map((fabric) =>
        fabric.id === id
          ? {
              ...fabric,
              category: input.category,
              brand,
              model,
              color: normalizeOptionalText(input.color),
              unit: input.unit,
              unitPrice: input.unitPrice,
              priceUpdatedAt: input.unitPrice === fabric.unitPrice ? fabric.priceUpdatedAt : at,
            }
          : fabric
      ),
    }));
    return true;
  },

  archiveFabric: (id, at = now()) => {
    const target = get().fabrics.find((fabric) => fabric.id === id);
    if (target === undefined) return false;
    if (target.archivedAt !== null) return true;
    set((state) => ({
      fabrics: state.fabrics.map((fabric) => (fabric.id === id ? { ...fabric, archivedAt: at } : fabric)),
    }));
    return true;
  },

  markFabricUsed: (id, at = now()) => {
    if (!get().fabrics.some((fabric) => fabric.id === id)) return;
    set((state) => ({
      fabrics: state.fabrics.map((fabric) => (fabric.id === id ? { ...fabric, lastUsedAt: at } : fabric)),
    }));
  },

  addPleatType: (name, ratioInput) => {
    const result = validatePleatType(name, ratioInput, get().pleatTypes);
    if (!result.ok) return null;

    const id = newId();
    set((state) => {
      // Sıra, en büyük mevcut sıra + 1: arşivliler dahil, boşluk doldurulmaz (`nextOrderNumber` deseni).
      const sortIndex = state.pleatTypes.reduce((highest, pleat) => Math.max(highest, pleat.sortIndex), -1) + 1;
      const pleat: PleatType = { id, sortIndex, name: result.name, ratio: result.ratio, archivedAt: null };
      return { pleatTypes: [...state.pleatTypes, pleat] };
    });
    return id;
  },

  updatePleatType: (id, name, ratioInput) => {
    if (!get().pleatTypes.some((pleat) => pleat.id === id)) return false;
    const result = validatePleatType(name, ratioInput, get().pleatTypes, id);
    if (!result.ok) return false;

    set((state) => ({
      pleatTypes: state.pleatTypes.map((pleat) =>
        pleat.id === id ? { ...pleat, name: result.name, ratio: result.ratio } : pleat
      ),
    }));
    return true;
  },

  archivePleatType: (id, at = now()) => {
    const target = get().pleatTypes.find((pleat) => pleat.id === id);
    if (target === undefined) return false;
    if (target.archivedAt !== null) return true;
    set((state) => ({
      pleatTypes: state.pleatTypes.map((pleat) => (pleat.id === id ? { ...pleat, archivedAt: at } : pleat)),
    }));
    return true;
  },

  addProductVariant: (productType, name, priceText, unit = 'm2') => {
    const result = validateProductVariant(name, priceText, productType, get().productVariants, undefined, unit);
    if (!result.ok) return null;

    const id = newId();
    set((state) => {
      const sortIndex = state.productVariants.reduce((highest, variant) => Math.max(highest, variant.sortIndex), -1) + 1;
      const variant: ProductVariant = { id, productType, sortIndex, name: result.name, unit: result.unit, unitPrice: result.unitPrice, optionKey: null, archivedAt: null };
      return { productVariants: [...state.productVariants, variant] };
    });
    return id;
  },

  updateProductVariant: (id, name, priceText, unit) => {
    const target = get().productVariants.find((variant) => variant.id === id);
    if (target === undefined) return false;
    const result = validateProductVariant(name, priceText, target.productType, get().productVariants, id, unit ?? target.unit);
    if (!result.ok) return false;
    if (result.name === target.name && result.unit === target.unit && result.unitPrice === target.unitPrice) return true;

    set((state) => ({
      productVariants: state.productVariants.map((variant) =>
        variant.id === id ? { ...variant, name: result.name, unit: result.unit, unitPrice: result.unitPrice } : variant
      ),
    }));
    return true;
  },

  setPliseKindPrice: (kind, priceText, unit) => {
    const existing = findPliseKindVariant(get().productVariants, kind);
    const result = validateProductVariant(OPTION_LABELS.pliseKind[kind], priceText, 'plise', get().productVariants, existing?.id, unit);
    if (!result.ok) return result;
    if (existing === undefined) {
      if (result.unitPrice === null && result.unit === 'm2') return { ok: true };
      const id = newId();
      set((state) => {
        const sortIndex = state.productVariants.reduce((highest, variant) => Math.max(highest, variant.sortIndex), -1) + 1;
        const variant: ProductVariant = { id, productType: 'plise', sortIndex, name: result.name, unit: result.unit, unitPrice: result.unitPrice, optionKey: kind, archivedAt: null };
        return { productVariants: [...state.productVariants, variant] };
      });
      return { ok: true };
    }
    if (existing.unit === result.unit && existing.unitPrice === result.unitPrice) return { ok: true };
    set((state) => ({
      productVariants: state.productVariants.map((variant) =>
        variant.id === existing.id ? { ...variant, unit: result.unit, unitPrice: result.unitPrice } : variant
      ),
    }));
    return { ok: true };
  },

  archiveProductVariant: (id, at = now()) => {
    const target = get().productVariants.find((variant) => variant.id === id);
    if (target === undefined) return false;
    if (target.archivedAt !== null) return true;
    set((state) => ({
      productVariants: state.productVariants.map((variant) => (variant.id === id ? { ...variant, archivedAt: at } : variant)),
    }));
    return true;
  },

  addContractClause: (text) => {
    const trimmed = text.trim();
    if (trimmed === '') return null;

    const id = newId();
    set((state) => {
      const sortIndex = state.contractClauses.reduce((highest, clause) => Math.max(highest, clause.sortIndex), -1) + 1;
      const clause: ContractClause = { id, sortIndex, text: trimmed, archivedAt: null };
      return { contractClauses: [...state.contractClauses, clause] };
    });
    return id;
  },

  updateContractClause: (id, text) => {
    const trimmed = text.trim();
    if (trimmed === '') return false;
    if (!get().contractClauses.some((clause) => clause.id === id)) return false;

    set((state) => ({
      contractClauses: state.contractClauses.map((clause) => (clause.id === id ? { ...clause, text: trimmed } : clause)),
    }));
    return true;
  },

  removeContractClause: (id, at = now()) => {
    const target = get().contractClauses.find((clause) => clause.id === id);
    if (target === undefined) return false;
    if (target.archivedAt !== null) return true;
    set((state) => ({
      contractClauses: state.contractClauses.map((clause) => (clause.id === id ? { ...clause, archivedAt: at } : clause)),
    }));
    return true;
  },

  setFabricAllowance: (cm) => {
    if (cm !== null && (!Number.isFinite(cm) || cm < 0)) return false;
    if (get().settings.fabricAllowanceCm === cm) return true;
    set({ settings: { ...get().settings, fabricAllowanceCm: cm } });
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

  setShopInfo: ({ name, address, phone, logo, taxOffice, taxNumber }) => {
    const shopName = normalizeOptionalText(name);
    const shopAddress = normalizeOptionalText(address);
    const shopPhone = normalizeOptionalText(phone);
    const current = get().settings;
    const shopTaxOffice = taxOffice === undefined ? current.shopTaxOffice : normalizeOptionalText(taxOffice);
    const shopTaxNumber = taxNumber === undefined ? current.shopTaxNumber : normalizeOptionalText(taxNumber);
    const shopLogo = logo === undefined ? current.shopLogo : isLogoDataUri(logo ?? null) ? logo : null;
    if (
      current.shopName === shopName &&
      current.shopAddress === shopAddress &&
      current.shopPhone === shopPhone &&
      current.shopLogo === shopLogo &&
      current.shopTaxOffice === shopTaxOffice &&
      current.shopTaxNumber === shopTaxNumber
    ) {
      return;
    }
    set({ settings: { ...current, shopName, shopAddress, shopPhone, shopLogo, shopTaxOffice, shopTaxNumber } });
  },

  hydrateCatalog: ({ fabrics, pleatTypes, productVariants, contractClauses, settings }) =>
    set({ fabrics, pleatTypes, productVariants, contractClauses, settings }),
},
    {
      allow: ['hydrateCatalog'],
      fallbacks: {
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
