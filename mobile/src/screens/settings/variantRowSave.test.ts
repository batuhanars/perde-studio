import { defaultShopSettings, findPliseKindVariant } from '@shared/domain/catalog';
import { variantDiffText } from '@shared/domain/pricing';
import { useCatalogStore } from '../../store/catalogStore';
import { saveFreeListVariantRow, savePliseKindRow } from './variantRowSave';

// Teslim Revize AN: Ayarlar → Türler satır kaydı ve fiyat penceresi çip metni.

const cat = () => useCatalogStore.getState();

beforeEach(() => {
  useCatalogStore.setState({ brands: [], fabrics: [], pleatTypes: [], productVariants: [], contractClauses: [], settings: defaultShopSettings() });
});

describe('plise tür satırı', () => {
  it('satırı olmayan tür kayıt açmaz (birim m², tutar boş = ücretsiz)', () => {
    expect(savePliseKindRow('slim', '', 'm2')).toEqual({ ok: true });
    expect(cat().productVariants).toEqual([]);
  });

  it('ilk girişte satır oluşur (ad = etiket, optionKey = tür), ikinci girişte yeni satır açmaz', () => {
    expect(savePliseKindRow('slim', '400', 'adet')).toEqual({ ok: true });
    expect(cat().productVariants).toHaveLength(1);
    expect(cat().productVariants[0]).toMatchObject({ productType: 'plise', optionKey: 'slim', name: 'Slim', unit: 'adet', unitPrice: 400, archivedAt: null });
    expect(savePliseKindRow('slim', '450,5', 'adet')).toEqual({ ok: true });
    expect(savePliseKindRow('slim', '450,5', 'mt')).toEqual({ ok: true });
    expect(cat().productVariants).toHaveLength(1);
    expect(findPliseKindVariant(cat().productVariants, 'slim')).toMatchObject({ unit: 'mt', unitPrice: 450.5 });
    // Tutarı silmek ücretsiz yapar: null (0 değil), satır kalır.
    expect(savePliseKindRow('slim', '', 'mt')).toEqual({ ok: true });
    expect(findPliseKindVariant(cat().productVariants, 'slim')).toMatchObject({ unitPrice: null });
  });

  it('geçersiz tutar kaydedilmez; hata döner, mevcut değer korunur', () => {
    savePliseKindRow('hook', '250', 'm2');
    const bad = savePliseKindRow('hook', 'abc', 'm2');
    expect(bad.ok).toBe(false);
    expect(findPliseKindVariant(cat().productVariants, 'hook')).toMatchObject({ unitPrice: 250 });
    expect(savePliseKindRow('hook', '-5', 'm2').ok).toBe(false);
    expect(savePliseKindRow('portray', 'x', 'm2').ok).toBe(false);
    expect(findPliseKindVariant(cat().productVariants, 'portray')).toBeUndefined();
  });

  it('plise satırları jaluzi tür listesine karışmaz', () => {
    savePliseKindRow('slim', '400', 'adet');
    cat().addProductVariant('jaluzi', 'Ahşap', '100');
    const jaluzi = cat().productVariants.filter((variant) => variant.productType === 'jaluzi');
    expect(jaluzi).toHaveLength(1);
  });
});

describe('jaluzi tür satırı', () => {
  it('ad, birim ve tutar güncellenir; tutar boş = ücretsiz (null)', () => {
    const id = cat().addProductVariant('jaluzi', 'Ahşap', '100')!;
    const variant = () => cat().productVariants.find((candidate) => candidate.id === id)!;
    expect(saveFreeListVariantRow(variant(), 'Ahşap 25 mm', '1.250,5', 'mt')).toEqual({ ok: true });
    expect(variant()).toMatchObject({ name: 'Ahşap 25 mm', unit: 'mt', unitPrice: 1250.5 });
    expect(saveFreeListVariantRow(variant(), 'Ahşap 25 mm', '', 'mt')).toEqual({ ok: true });
    expect(variant().unitPrice).toBeNull();
  });

  it('ad tekrarı reddedilir (Türkçe harf duyarsız), geçersiz tutar kaydedilmez', () => {
    cat().addProductVariant('jaluzi', 'Ahşap', '100');
    const id = cat().addProductVariant('jaluzi', 'Metal', '200')!;
    const variant = () => cat().productVariants.find((candidate) => candidate.id === id)!;
    const dup = saveFreeListVariantRow(variant(), ' AHŞAP ', '200', 'm2');
    expect(dup).toEqual({ ok: false, error: 'Bu adla bir tür zaten var.' });
    expect(variant()).toMatchObject({ name: 'Metal', unitPrice: 200 });
    expect(saveFreeListVariantRow(variant(), 'Metal', 'abc', 'm2').ok).toBe(false);
    expect(saveFreeListVariantRow(variant(), '  ', '200', 'm2').ok).toBe(false);
    expect(variant()).toMatchObject({ name: 'Metal', unitPrice: 200 });
  });
});

describe('variantDiffText (fiyat penceresi çipi)', () => {
  it('ücretliyse artı ve birimli, ücretsizse "Ücretsiz"', () => {
    expect(variantDiffText({ unit: 'm2', unitPrice: 500 })).toBe('+500 TL/m²');
    expect(variantDiffText({ unit: 'mt', unitPrice: 1250.5 })).toBe('+1.250,50 TL/mt');
    expect(variantDiffText({ unit: 'adet', unitPrice: 300 })).toBe('+300 TL/adet');
    expect(variantDiffText({ unit: 'm2', unitPrice: null })).toBe('Ücretsiz');
    expect(variantDiffText({ unit: 'm2', unitPrice: 0 })).toBe('Ücretsiz');
  });
});
