import { buildLineItemCatalogSave, DUPLICATE_FABRIC_ERROR, defaultShopSettings, fabricsInCategory, searchFabrics } from '@shared/domain/catalog';
import { useCatalogStore } from '../store/catalogStore';

// Teslim Revize AN3: ek kalem / aksesuar formunda "Kataloğa da kaydet" (saf yardımcı; RN render testi yok).

const cat = () => useCatalogStore.getState();

beforeEach(() => {
  useCatalogStore.setState({ brands: [], fabrics: [], pleatTypes: [], productVariants: [], contractClauses: [], settings: defaultShopSettings() });
});

const base = { category: 'side_product' as const, brand: 'Korniş', model: 'Alüminyum', unit: 'mt' as const, priceText: '85,5' };

describe('buildLineItemCatalogSave', () => {
  it('doğru grupta kayıt girdisi + kalem adı = fabricLabel (Marka – Model); birim ve fiyat formdan', () => {
    const result = buildLineItemCatalogSave(base, []);
    expect(result).toEqual({
      ok: true,
      input: { category: 'side_product', brand: 'Korniş', model: 'Alüminyum', color: '', unit: 'mt', unitPrice: 85.5 },
      label: 'Korniş – Alüminyum',
    });
    const accessory = buildLineItemCatalogSave({ ...base, category: 'accessory', unit: 'adet', priceText: '' }, []);
    expect(accessory).toMatchObject({ ok: true, input: { category: 'accessory', unit: 'adet', unitPrice: null } });
  });

  it('marka ve model zorunlu (kırpılmış): boşsa hata metni olmadan geçersiz (Kaydet pasif)', () => {
    expect(buildLineItemCatalogSave({ ...base, brand: '   ' }, [])).toEqual({ ok: false, error: null });
    expect(buildLineItemCatalogSave({ ...base, model: '' }, [])).toEqual({ ok: false, error: null });
  });

  it('ayrıştırılamayan fiyat sessizce boşa düşmez: geçersiz', () => {
    expect(buildLineItemCatalogSave({ ...base, priceText: 'abc' }, [])).toEqual({ ok: false, error: null });
  });

  it('boşluklu marka/model kırpılır; etiket kırpılmış', () => {
    expect(buildLineItemCatalogSave({ ...base, brand: '  Korniş ', model: ' Alüminyum  ' }, [])).toMatchObject({ ok: true, label: 'Korniş – Alüminyum' });
  });

  it('aynı kayıt varsa engellenir (DUPLICATE_FABRIC_ERROR; Türkçe büyük/küçük harf duyarsız); başka grup/birim çakışmaz', () => {
    cat().addFabric({ category: 'side_product', brand: 'Korniş', model: 'Alüminyum', color: '', unit: 'mt', unitPrice: 1 });
    expect(buildLineItemCatalogSave({ ...base, brand: 'KORNİŞ' }, cat().fabrics)).toEqual({ ok: false, error: DUPLICATE_FABRIC_ERROR });
    expect(buildLineItemCatalogSave({ ...base, category: 'accessory' }, cat().fabrics).ok).toBe(true);
    expect(buildLineItemCatalogSave({ ...base, unit: 'adet' }, cat().fabrics).ok).toBe(true);
  });
});

describe('kataloğa kayıt sonucu', () => {
  it('kayıt yan ürün grubunda açılır ve Katalogdan Seç aramasında çıkar; kutu kapalıyken (çağrı yok) katalog değişmez', () => {
    expect(cat().fabrics).toEqual([]);
    const result = buildLineItemCatalogSave(base, cat().fabrics);
    if (!result.ok) throw new Error('beklenmeyen');
    const id = cat().addFabric(result.input)!;
    expect(id).not.toBeNull();
    expect(fabricsInCategory(cat().fabrics, 'side_product').map((fabric) => fabric.id)).toEqual([id]);
    expect(searchFabrics(cat().fabrics, 'alüminyum', undefined, 'side_product')).toHaveLength(1);
    // Aynı girdiyle ikinci kayıt store'da da reddedilir.
    expect(cat().addFabric(result.input)).toBeNull();
    expect(cat().fabrics).toHaveLength(1);
  });
});
