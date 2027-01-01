import {
  brandsOf,
  categoryForProduct,
  CATALOG_CATEGORIES,
  UNIT_DISPLAY_ORDER,
  fabricsInCategory,
  buildFabricInput,
  catalogSummary,
  emptyCatalogMessage,
  shopInitials,
  fabricColumns,
  fabricLabel,
  fabricUnitLabel,
  pleatTypesNewestFirst,
  filterFabricsByBrand,
  sameName,
  findDuplicateFabric,
  formatPleatRatio,
  orderItemDraftFromFabric,
  priceToText,
  recentModelLine,
  recentFabrics,
  searchFabrics,
  validatePleatType,
  variantLabel,
  type Fabric,
  type PleatType,
} from './catalog';
import type { ProductType } from './types';

function fabric(overrides: Partial<Fabric> & { id: string }): Fabric {
  return {
    category: 'fabric',
    brand: 'Taç',
    brandId: null,
    model: 'Gold',
    color: 'V2',
    unit: 'mt',
    unitPrice: 670,
    priceUpdatedAt: null,
    lastUsedAt: null,
    createdAt: '2026-10-10T08:00:00.000Z',
    archivedAt: null,
    ...overrides,
  };
}

function pleat(overrides: Partial<PleatType> & { id: string }): PleatType {
  return { sortIndex: 0, name: "3'lü", ratio: 3, archivedAt: null, ...overrides };
}

describe('searchFabrics', () => {
  const fabrics = [
    fabric({ id: 'a', brand: 'Taç', model: 'Gold', color: 'V2' }),
    fabric({ id: 'b', brand: 'Işık', model: 'Ipek', color: null }),
    fabric({ id: 'c', brand: 'Zorlu', model: 'İpek', color: 'Krem', unit: 'm2' }),
    fabric({ id: 'd', brand: 'Taç', model: 'Eski', color: null, archivedAt: '2026-10-11T00:00:00.000Z' }),
  ];

  it('boş sorgu arşivlileri hariç hepsini marka, model sırasıyla verir', () => {
    expect(searchFabrics(fabrics, '').map((f) => f.id)).toEqual(['b', 'a', 'c']);
  });

  it('marka, model ve renk içinde arar', () => {
    expect(searchFabrics(fabrics, 'gold').map((f) => f.id)).toEqual(['a']);
    expect(searchFabrics(fabrics, 'krem').map((f) => f.id)).toEqual(['c']);
    expect(searchFabrics(fabrics, 'v2').map((f) => f.id)).toEqual(['a']);
  });

  it('Türkçe harf duyarsız: İpek/ipek ve Işık/ışık', () => {
    expect(searchFabrics(fabrics, 'ipek').map((f) => f.id)).toEqual(['c']); // "İpek" -> "ipek"
    expect(searchFabrics(fabrics, 'İPEK').map((f) => f.id)).toEqual(['c']);
    expect(searchFabrics(fabrics, 'ışık').map((f) => f.id)).toEqual(['b']);
    expect(searchFabrics(fabrics, 'IŞIK').map((f) => f.id)).toEqual(['b']);
    expect(searchFabrics(fabrics, 'ıpek').map((f) => f.id)).toEqual(['b']); // "Ipek" -> "ıpek"
  });

  it('birim süzgeci: yalnız o birimdeki kayıtlar', () => {
    expect(searchFabrics(fabrics, '', 'm2').map((f) => f.id)).toEqual(['c']);
    expect(searchFabrics(fabrics, '', 'adet')).toEqual([]);
  });

  it('arşivli kumaş aramada çıkmaz', () => {
    expect(searchFabrics(fabrics, 'eski')).toEqual([]);
  });
});

describe('recentFabrics', () => {
  it('lastUsedAt azalan, birime uyan, arşivsiz, kullanılmışlar; limit uygulanır', () => {
    const fabrics = [
      fabric({ id: 'a', lastUsedAt: '2026-10-01T00:00:00.000Z' }),
      fabric({ id: 'b', lastUsedAt: '2026-10-03T00:00:00.000Z' }),
      fabric({ id: 'c', lastUsedAt: '2026-10-02T00:00:00.000Z' }),
      fabric({ id: 'd', lastUsedAt: null }),
      fabric({ id: 'e', lastUsedAt: '2026-10-09T00:00:00.000Z', unit: 'm2' }),
      fabric({ id: 'f', lastUsedAt: '2026-10-08T00:00:00.000Z', archivedAt: '2026-10-09T00:00:00.000Z' }),
    ];
    expect(recentFabrics(fabrics, 'mt').map((f) => f.id)).toEqual(['b', 'c', 'a']);
    expect(recentFabrics(fabrics, 'mt', 2).map((f) => f.id)).toEqual(['b', 'c']);
    expect(recentFabrics(fabrics, 'm2').map((f) => f.id)).toEqual(['e']);
  });

  it('varsayılan limit 6', () => {
    const many = Array.from({ length: 9 }, (_, i) =>
      fabric({ id: `f${i}`, lastUsedAt: `2026-10-0${i + 1}T00:00:00.000Z` })
    );
    expect(recentFabrics(many, 'mt')).toHaveLength(6);
  });
});

describe('fabricLabel / brandsOf', () => {
  it('"Taç – Gold – V2"; renk yoksa "Taç – Gold"', () => {
    expect(fabricLabel(fabric({ id: 'a' }))).toBe('Taç – Gold – V2');
    expect(fabricLabel(fabric({ id: 'a', color: null }))).toBe('Taç – Gold');
  });

  it('tekil markalar, Türkçe alfabetik, arşivlilerin markası hariç', () => {
    const fabrics = [
      fabric({ id: 'a', brand: 'Zorlu' }),
      fabric({ id: 'b', brand: 'Işık' }),
      fabric({ id: 'c', brand: 'Taç' }),
      fabric({ id: 'd', brand: 'Taç' }),
      fabric({ id: 'e', brand: 'Arşiv', archivedAt: '2026-10-09T00:00:00.000Z' }),
    ];
    expect(brandsOf(fabrics)).toEqual(['Işık', 'Taç', 'Zorlu']);
  });
});

describe('findDuplicateFabric (Fiyat Düzeltme D3)', () => {
  const existing = [fabric({ id: 'a', brand: 'Taç', model: 'İpek', color: 'V2', unit: 'mt' })];
  const same = { category: 'fabric' as const, brand: 'Taç', model: 'İpek', color: 'V2' as string | null, unit: 'mt' as const };

  it('aynı marka+model+renk+birim çakışır; kırpma ve Türkçe büyük/küçük harf duyarsız', () => {
    expect(findDuplicateFabric(existing, same)?.id).toBe('a');
    // Türkçe: "İ" küçüğü "i"dir, "I" küçüğü "ı"dır; "ipek" ile "İpek" aynı, "IPEK" ise "ıpek" (farklı)
    expect(findDuplicateFabric(existing, { category: 'fabric', brand: ' TAÇ ', model: 'İPEK', color: ' v2 ', unit: 'mt' })?.id).toBe('a');
    expect(findDuplicateFabric(existing, { category: 'fabric', brand: 'taç', model: 'ipek', color: 'V2', unit: 'mt' })?.id).toBe('a');
    expect(findDuplicateFabric(existing, { category: 'fabric', brand: 'Taç', model: 'IPEK', color: 'V2', unit: 'mt' })).toBeUndefined();
  });

  it('renk boş ile null aynı sayılır', () => {
    const noColor = [fabric({ id: 'b', color: null })];
    expect(findDuplicateFabric(noColor, { category: 'fabric', brand: 'Taç', model: 'Gold', color: null, unit: 'mt' })?.id).toBe('b');
    expect(findDuplicateFabric(noColor, { category: 'fabric', brand: 'Taç', model: 'Gold', color: '  ', unit: 'mt' })?.id).toBe('b');
    expect(findDuplicateFabric(noColor, { category: 'fabric', brand: 'Taç', model: 'Gold', color: 'V2', unit: 'mt' })).toBeUndefined();
  });

  it('farklı birim çakışmaz; birim fiyat anahtarın parçası değil', () => {
    expect(findDuplicateFabric(existing, { ...same, unit: 'm2' })).toBeUndefined();
    const priced = [fabric({ id: 'c', unitPrice: 999 })];
    expect(findDuplicateFabric(priced, { category: 'fabric', brand: 'Taç', model: 'Gold', color: 'V2', unit: 'mt' })?.id).toBe('c');
  });

  it('arşivli kayıt çakışma sayılmaz; düzenlemede kaydın kendisi sayılmaz', () => {
    const archived = [fabric({ id: 'd', archivedAt: '2026-10-11T00:00:00.000Z' })];
    expect(findDuplicateFabric(archived, { category: 'fabric', brand: 'Taç', model: 'Gold', color: 'V2', unit: 'mt' })).toBeUndefined();
    expect(findDuplicateFabric(existing, same, 'a')).toBeUndefined();
    const two = [...existing, fabric({ id: 'e', brand: 'Taç', model: 'İpek', color: 'V2', unit: 'mt' })];
    expect(findDuplicateFabric(two, same, 'a')?.id).toBe('e');
  });
});

describe('validatePleatType (F9)', () => {
  const existing = [pleat({ id: 'p1', name: "3'lü" }), pleat({ id: 'p2', name: 'Amerikan', archivedAt: 'x' })];

  it('geçerli girdi: ad kırpılır, katsayı virgülle ayrıştırılır', () => {
    expect(validatePleatType('  S pile ', '2,5', existing)).toEqual({ ok: true, name: 'S pile', ratio: 2.5 });
  });

  it('boş ad reddedilir', () => {
    expect(validatePleatType('   ', '3', existing)).toEqual({ ok: false, error: 'Pile adı boş olamaz.' });
  });

  it('katsayı boş, sıfır ya da ayrıştırılamıyorsa reddedilir', () => {
    const error = { ok: false, error: 'Katsayı sıfırdan büyük olmalı.' };
    expect(validatePleatType('A', '', existing)).toEqual(error);
    expect(validatePleatType('A', '0', existing)).toEqual(error);
    expect(validatePleatType('A', 'abc', existing)).toEqual(error);
    expect(validatePleatType('A', '-1', existing)).toEqual(error);
  });

  it('aynı ad Türkçe büyük/küçük harf duyarsız reddedilir', () => {
    const dup = { ok: false, error: 'Bu adla bir pile türü zaten var.' };
    expect(validatePleatType("3'LÜ", '3', existing)).toEqual(dup);
    expect(validatePleatType('ışık', '2', [pleat({ id: 'x', name: 'Işık' })])).toEqual(dup);
  });

  it('arşivli adla çakışma sayılmaz; düzenlemede kendi adı çakışma değil', () => {
    expect(validatePleatType('Amerikan', '3', existing).ok).toBe(true);
    expect(validatePleatType("3'lü", '3,5', existing, 'p1').ok).toBe(true);
    expect(validatePleatType("3'lü", '3', existing, 'p2').ok).toBe(false);
  });
});

describe('katalog ekranı yardımcıları (Fiyat Tur P2)', () => {
  const make = (over: Partial<Fabric>): Fabric => ({
    id: Math.random().toString(),
    category: 'fabric',
    brand: 'Taç',
    brandId: null,
    model: 'Gold',
    color: null,
    unit: 'mt',
    unitPrice: null,
    priceUpdatedAt: null,
    lastUsedAt: null,
    createdAt: '2026-10-10T00:00:00.000Z',
    archivedAt: null,
    ...over,
  });

  it('fabricUnitLabel: m2 -> m²', () => {
    expect(fabricUnitLabel('m2')).toBe('m²');
    expect(fabricUnitLabel('mt')).toBe('mt');
    expect(fabricUnitLabel('adet')).toBe('adet');
  });

  it('filterFabricsByBrand: null hepsi, marka süzer', () => {
    const list = [make({ brand: 'Taç' }), make({ brand: 'DNZ' })];
    expect(filterFabricsByBrand(list, null)).toHaveLength(2);
    expect(filterFabricsByBrand(list, 'DNZ').map((f) => f.brand)).toEqual(['DNZ']);
    expect(filterFabricsByBrand(list, 'Yok')).toEqual([]);
  });

  it('catalogSummary: arşivliler sayılmaz', () => {
    const list = [make({ brand: 'Taç' }), make({ brand: 'Taç', model: 'B' }), make({ brand: 'DNZ' }), make({ brand: 'Eski', archivedAt: 'x' })];
    expect(catalogSummary(list, 'fabric')).toBe('3 kayıt · 2 marka');
    expect(catalogSummary([], 'fabric')).toBe('0 kayıt · 0 marka');
  });

  it('catalogSummary: yalnız seçili grubu sayar', () => {
    const list = [make({ brand: 'Taç' }), make({ brand: 'Somfy', category: 'mechanical' }), make({ brand: 'Somfy', model: 'B', category: 'mechanical' })];
    expect(catalogSummary(list, 'mechanical')).toBe('2 kayıt · 1 marka');
    expect(catalogSummary(list, 'wallpaper')).toBe('0 kayıt · 0 marka');
  });

  it('emptyCatalogMessage: iki ayrı metin', () => {
    expect(emptyCatalogMessage(0, 0)).toBe('Henüz kayıt eklenmedi.');
    expect(emptyCatalogMessage(3, 0)).toBe('Eşleşen kayıt bulunamadı.');
    expect(emptyCatalogMessage(3, 2)).toBeNull();
  });

  it('formatPleatRatio: virgüllü', () => {
    expect(formatPleatRatio(3)).toBe('×3');
    expect(formatPleatRatio(2.5)).toBe('×2,5');
  });

  it('priceToText / buildFabricInput: virgül, boş fiyat, geçersiz fiyat', () => {
    expect(priceToText(null)).toBe('');
    expect(priceToText(670)).toBe('670');
    expect(priceToText(6.5)).toBe('6,5');

    const base = { category: 'fabric' as const, brand: ' Taç ', model: 'Gold', color: '', unit: 'mt' as const };
    expect(buildFabricInput({ ...base, priceText: '670,50' })).toMatchObject({ ok: true, input: { unitPrice: 670.5 } });
    expect(buildFabricInput({ ...base, priceText: '  ' })).toMatchObject({ ok: true, input: { unitPrice: null } });
    expect(buildFabricInput({ ...base, priceText: 'abc' })).toEqual({ ok: false });
    expect(buildFabricInput({ ...base, brand: ' ', priceText: '' })).toEqual({ ok: false });
    expect(buildFabricInput({ ...base, model: '', priceText: '' })).toEqual({ ok: false });
  });
});

describe('fabricColumns (kumaş seçicisi sütunları)', () => {
  const list = [
    fabric({ id: '1', brand: 'Perdino', model: 'Orix', color: 'V1' }),
    fabric({ id: '2', brand: 'Taç', model: 'Gold', color: 'V1' }),
    fabric({ id: '3', brand: 'Taç', model: 'Gold', color: 'V2' }),
    fabric({ id: '4', brand: 'Taç', model: 'Linen', color: null }),
  ];

  it('marka seçili değilse yalnız markalar', () => {
    expect(fabricColumns(list, null, null)).toEqual({ brands: ['Perdino', 'Taç'], models: [], variants: [] });
  });

  it('marka seçilince modelleri, model seçilince varyantları', () => {
    const byBrand = fabricColumns(list, 'Taç', null);
    expect(byBrand.models).toEqual(['Gold', 'Linen']);
    expect(byBrand.variants).toEqual([]);
    const byModel = fabricColumns(list, 'Taç', 'Gold');
    expect(byModel.variants.map((f) => f.id)).toEqual(['2', '3']);
  });

  it('renksiz kayıt "—" olarak listelenir; son kullanılan kartı yalnız modeli yazar', () => {
    expect(variantLabel(list[3])).toBe('—');
    expect(recentModelLine(list[2])).toBe('Gold – V2');
    expect(recentModelLine(list[3])).toBe('Linen');
  });
});

describe('marka/model gruplaması büyük/küçük harf duyarsız (Küçük Tur T2)', () => {
  const list = [
    fabric({ id: '1', brand: 'tac', model: 'ipek', color: 'A', createdAt: '2026-10-11T00:00:00.000Z' }),
    fabric({ id: '2', brand: 'Tac', model: 'İpek', color: 'B', createdAt: '2026-10-09T00:00:00.000Z' }),
    fabric({ id: '3', brand: 'TAC', model: 'Gold', color: 'C', createdAt: '2026-10-12T00:00:00.000Z' }),
    fabric({ id: '4', brand: 'Zorlu', model: 'Linen', color: null }),
    fabric({ id: '5', brand: 'Eski', archivedAt: '2026-10-11T00:00:00.000Z' }),
  ];

  it('Tac/tac/TAC tek çip; görünen yazılış ilk eklenenin', () => {
    expect(brandsOf(list)).toEqual(['Tac', 'Zorlu']);
  });

  it('sayım: tek marka sayılır', () => {
    expect(catalogSummary(list, 'fabric')).toBe('4 kayıt · 2 marka');
  });

  it('süzme her yazılışı getirir', () => {
    expect(filterFabricsByBrand(list, 'Tac').map((f) => f.id)).toEqual(['1', '2', '3']);
    expect(filterFabricsByBrand(list, 'tac')).toHaveLength(3);
  });

  it('model sütununda İpek/ipek tek; yazılış ilk eklenenin', () => {
    const columns = fabricColumns(searchFabrics(list, ''), 'TAC', null);
    expect(columns.brands).toEqual(['Tac', 'Zorlu']);
    expect(columns.models).toEqual(['Gold', 'İpek']);
    expect(fabricColumns(searchFabrics(list, ''), 'tac', 'ipek').variants.map((f) => f.id)).toEqual(['1', '2']);
  });

  it('sameName: kırpılmış, Türkçe harf duyarsız', () => {
    expect(sameName(' Tac', 'TAC ')).toBe(true);
    expect(sameName('İpek', 'ipek')).toBe(true);
    expect(sameName('Tac', 'Taç')).toBe(false);
  });
});

describe('shopInitials', () => {
  it('ilk iki kelimenin baş harfleri, Türkçe büyük harf', () => {
    expect(shopInitials('Yıldırım Perde Dekorasyon')).toBe('YP');
    expect(shopInitials('ışık perde')).toBe('IP');
    expect(shopInitials('izmir perde')).toBe('İP');
  });
  it('tek kelime ilk iki harf; boş güvenli', () => {
    expect(shopInitials('Zengi')).toBe('ZE');
    expect(shopInitials('Z')).toBe('Z');
    expect(shopInitials('')).toBe('');
    expect(shopInitials('   ')).toBe('');
    expect(shopInitials(null)).toBe('');
  });
});

describe('pleatTypesNewestFirst (Teslim D-a)', () => {
  it('sortIndex azalan gösterir, saklanan sıra ve sortIndex değerleri değişmez', () => {
    const stored = [
      { id: 'a', sortIndex: 0, name: 'Düz', ratio: 2, archivedAt: null },
      { id: 'b', sortIndex: 1, name: 'Pens', ratio: 2.5, archivedAt: null },
      { id: 'c', sortIndex: 2, name: 'Kruvaze', ratio: 3, archivedAt: null },
    ];
    const shown = pleatTypesNewestFirst(stored);
    expect(shown.map((p) => p.id)).toEqual(['c', 'b', 'a']);
    expect(stored.map((p) => p.id)).toEqual(['a', 'b', 'c']);
    expect(shown.map((p) => p.sortIndex)).toEqual([2, 1, 0]);
  });
});

describe('seçici: birim süzmesi (Teslim Revize R2)', () => {
  const fabrics = [
    fabric({ id: 'mt', category: 'fabric', unit: 'mt', lastUsedAt: '2026-10-01T00:00:00.000Z' }),
    fabric({ id: 'm2', category: 'fabric', model: 'M2', unit: 'm2', lastUsedAt: '2026-10-02T00:00:00.000Z' }),
    fabric({ id: 'adet', category: 'fabric', model: 'Adet', unit: 'adet', lastUsedAt: '2026-10-03T00:00:00.000Z' }),
    fabric({ id: 'mech-m2', category: 'mechanical', model: 'Jaluzi', unit: 'm2' }),
    fabric({ id: 'mech-adet', category: 'mechanical', model: 'Motor', unit: 'adet' }),
  ];

  it('rustik dışında birim verilmez: grubun bütün kayıtları (arama ve son kullanılanlar dahil) görünür', () => {
    expect(searchFabrics(fabrics, '', undefined, 'fabric').map((f) => f.unit).sort()).toEqual(['adet', 'm2', 'mt']);
    expect(searchFabrics(fabrics, '', undefined, 'mechanical').map((f) => f.id).sort()).toEqual(['mech-adet', 'mech-m2']);
    expect(searchFabrics(fabrics, 'adet', undefined, 'fabric').map((f) => f.id)).toEqual(['adet']);
    expect(recentFabrics(fabrics, undefined, undefined, 'fabric').map((f) => f.id)).toEqual(['adet', 'm2', 'mt']);
  });

  it('rustikte yalnız mt kayıtları', () => {
    expect(searchFabrics(fabrics, '', ['mt'], 'fabric').map((f) => f.id)).toEqual(['mt']);
    expect(recentFabrics(fabrics, ['mt'], undefined, 'fabric').map((f) => f.id)).toEqual(['mt']);
  });
});

describe('katalog grupları (Teslim K1)', () => {
  it('CATALOG_CATEGORIES: sekme sırası ve izinli birimler', () => {
    expect(CATALOG_CATEGORIES.map((info) => info.category)).toEqual(['fabric', 'mechanical', 'side_product', 'accessory', 'wallpaper']);
    expect(CATALOG_CATEGORIES.map((info) => info.allowedUnits)).toEqual([['mt', 'm2', 'adet'], ['mt', 'm2', 'adet'], ['mt', 'm2', 'adet'], ['mt', 'm2', 'adet'], ['m2', 'adet']]);
    expect(CATALOG_CATEGORIES.map((info) => info.defaultUnit)).toEqual(['mt', 'm2', 'adet', 'adet', 'adet']);
    for (const info of CATALOG_CATEGORIES) expect(info.allowedUnits).toEqual(UNIT_DISPLAY_ORDER.filter((u) => info.allowedUnits.includes(u)));
    expect(CATALOG_CATEGORIES.map((info) => info.newLabel)).toEqual(['Yeni Kumaş', 'Yeni Mekanik', 'Yeni Yan Ürün', 'Yeni Aksesuar', 'Yeni Duvar Kağıdı']);
  });

  it('categoryForProduct: her ürün tipi bir gruba düşer', () => {
    const expected: Record<ProductType, string> = {
      tul: 'fabric', fon: 'fabric', guneslik: 'fabric',
      stor: 'mechanical', dikey_stor: 'mechanical', zebra: 'mechanical', tul_stor: 'mechanical', jaluzi: 'mechanical', plise: 'mechanical', katlama: 'mechanical',
      rustik: 'accessory', duvar_kagidi: 'wallpaper',
    };
    for (const [type, category] of Object.entries(expected)) {
      expect(categoryForProduct(type as ProductType)).toBe(category);
    }
  });

  const mixed = [
    fabric({ id: 'k', brand: 'Taç', category: 'fabric', lastUsedAt: '2026-10-12T00:00:00.000Z' }),
    fabric({ id: 'm', brand: 'Somfy', category: 'mechanical', unit: 'm2', lastUsedAt: '2026-10-13T00:00:00.000Z' }),
    fabric({ id: 'a', brand: 'Valens', category: 'accessory', unit: 'mt', lastUsedAt: '2026-10-14T00:00:00.000Z' }),
    fabric({ id: 'a2', brand: 'Valens', model: 'Braket', category: 'accessory', unit: 'adet' }),
    fabric({ id: 'x', brand: 'Eski', category: 'fabric', archivedAt: '2026-10-15T00:00:00.000Z' }),
  ];

  it('fabricsInCategory: yalnız grup, arşivliler hariç', () => {
    expect(fabricsInCategory(mixed, 'fabric').map((f) => f.id)).toEqual(['k']);
    expect(fabricsInCategory(mixed, 'accessory').map((f) => f.id)).toEqual(['a2', 'a']);
    expect(fabricsInCategory(mixed, 'wallpaper')).toEqual([]);
  });

  it('seçici: mekanik kaydı kumaş seçicisinde yok ve tersi', () => {
    expect(searchFabrics(mixed, '', 'mt', 'fabric').map((f) => f.id)).toEqual(['k']);
    expect(searchFabrics(mixed, '', 'm2', 'mechanical').map((f) => f.id)).toEqual(['m']);
    expect(searchFabrics(mixed, '', 'm2', 'fabric')).toEqual([]);
  });

  it('seçici: rustik yalnız aksesuar + mt', () => {
    expect(searchFabrics(mixed, '', ['mt'], categoryForProduct('rustik')).map((f) => f.id)).toEqual(['a']);
  });

  it('son kullanılanlar gruba göre süzülür', () => {
    expect(recentFabrics(mixed, 'mt', 6, 'fabric').map((f) => f.id)).toEqual(['k']);
    expect(recentFabrics(mixed, 'mt', 6, 'accessory').map((f) => f.id)).toEqual(['a']);
    expect(recentFabrics(mixed, 'm2', 6, 'mechanical').map((f) => f.id)).toEqual(['m']);
    expect(recentFabrics(mixed, 'mt').map((f) => f.id)).toEqual(['a', 'k']); // grup verilmezse bugünkü davranış
  });

  it('aynı kayıt kontrolü grubu içerir: aynı ad iki ayrı grupta olabilir', () => {
    const existing = [fabric({ id: 'k', category: 'fabric' })];
    const candidate = { category: 'fabric' as const, brand: 'Taç', model: 'Gold', color: 'V2' as string | null, unit: 'mt' as const };
    expect(findDuplicateFabric(existing, candidate)?.id).toBe('k');
    expect(findDuplicateFabric(existing, { ...candidate, category: 'accessory' })).toBeUndefined();
  });
});

describe('orderItemDraftFromFabric (Teslim K5)', () => {
  it('ad, birim ve birim fiyat kopyalanır; fiyat yoksa boş metin', () => {
    expect(orderItemDraftFromFabric(fabric({ id: 'u', brand: 'Valens', model: 'Braket', color: null, unit: 'adet', unitPrice: 450.5 }))).toEqual({
      name: 'Valens – Braket',
      unit: 'adet',
      priceText: '450,5',
    });
    expect(orderItemDraftFromFabric(fabric({ id: 'v', unitPrice: null })).priceText).toBe('');
  });
});
