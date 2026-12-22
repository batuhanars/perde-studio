import { defaultShopSettings } from '@shared/domain/catalog';
import { liveClauses } from '@shared/domain/contractClause';
import { useCatalogStore } from './catalogStore';

const T0 = '2026-10-10T08:00:00.000Z';
const T1 = '2026-10-10T09:00:00.000Z';

const cat = () => useCatalogStore.getState();

beforeEach(() => {
  useCatalogStore.setState({ brands: [], fabrics: [], pleatTypes: [], productVariants: [], contractClauses: [], settings: defaultShopSettings() });
});

const GOLD = { category: 'fabric' as const, brand: 'Taç', model: 'Gold', color: 'V2', unit: 'mt' as const, unitPrice: 670 };

describe('kumaş', () => {
  it('ekler: renk boşsa null, fiyat girildiyse priceUpdatedAt damgalanır', () => {
    const id = cat().addFabric({ ...GOLD, brand: '  Taç ', color: '  ' }, T0)!;
    expect(cat().fabrics).toEqual([
      {
        id,
        category: 'fabric',
        brand: 'Taç',
        brandId: null,
        model: 'Gold',
        color: null,
        unit: 'mt',
        unitPrice: 670,
        priceUpdatedAt: T0,
        lastUsedAt: null,
        createdAt: T0,
        archivedAt: null,
      },
    ]);
  });

  it('fiyat girilmediyse null kalır (0 değil) ve priceUpdatedAt null', () => {
    cat().addFabric({ ...GOLD, unitPrice: null }, T0);
    expect(cat().fabrics[0].unitPrice).toBeNull();
    expect(cat().fabrics[0].priceUpdatedAt).toBeNull();
  });

  it('marka ya da model boşsa oluşturulmaz', () => {
    expect(cat().addFabric({ ...GOLD, brand: ' ' })).toBeNull();
    expect(cat().addFabric({ ...GOLD, model: '' })).toBeNull();
    expect(cat().fabrics).toEqual([]);
  });

  it('D3: aynı marka+model+renk+birim ikinci kez eklenmez; başka birimle eklenir; düzenleme çakışmaya düşemez', () => {
    cat().addFabric(GOLD, T0);
    expect(cat().addFabric({ ...GOLD, brand: 'taç', model: 'GOLD', color: ' v2 ', unitPrice: 1 })).toBeNull();
    expect(cat().fabrics).toHaveLength(1);

    const m2 = cat().addFabric({ ...GOLD, unit: 'm2' as const }, T0)!;
    expect(m2).not.toBeNull();
    const other = cat().addFabric({ ...GOLD, model: 'Silver' }, T0)!;

    expect(cat().updateFabric(other, { ...GOLD, model: 'gold' })).toBe(false);
    expect(cat().fabrics.find((f) => f.id === other)!.model).toBe('Silver');
    expect(cat().updateFabric(other, { ...GOLD, model: 'Silver', unitPrice: 5 })).toBe(true); // kendisiyle çakışmaz
  });

  it('priceUpdatedAt yalnız fiyat değişince yenilenir', () => {
    const id = cat().addFabric(GOLD, T0)!;
    cat().updateFabric(id, { ...GOLD, color: 'V3' }, T1);
    expect(cat().fabrics[0]).toMatchObject({ color: 'V3', priceUpdatedAt: T0 });

    cat().updateFabric(id, { ...GOLD, color: 'V3', unitPrice: 700 }, T1);
    expect(cat().fabrics[0]).toMatchObject({ unitPrice: 700, priceUpdatedAt: T1 });
  });

  it('updateFabric: yok ya da boş marka/model reddedilir', () => {
    const id = cat().addFabric(GOLD, T0)!;
    expect(cat().updateFabric('yok', GOLD)).toBe(false);
    expect(cat().updateFabric(id, { ...GOLD, brand: '' })).toBe(false);
  });

  it('arşiv: silmez, damgalar; ikinci çağrı damgayı değiştirmez', () => {
    const id = cat().addFabric(GOLD, T0)!;
    expect(cat().archiveFabric(id, T1)).toBe(true);
    expect(cat().archiveFabric(id, '2030-01-01T00:00:00.000Z')).toBe(true);
    expect(cat().fabrics).toHaveLength(1);
    expect(cat().fabrics[0].archivedAt).toBe(T1);
    expect(cat().archiveFabric('yok')).toBe(false);
  });

  it('markFabricUsed lastUsedAt yazar; bilinmeyen id sessiz', () => {
    const id = cat().addFabric(GOLD, T0)!;
    cat().markFabricUsed(id, T1);
    cat().markFabricUsed('yok', T1);
    expect(cat().fabrics[0].lastUsedAt).toBe(T1);
  });
});

describe('pile türü', () => {
  it("ekleme sırasıyla sortIndex alır; geçersiz girdi eklenmez", () => {
    cat().addPleatType("3'lü", '3');
    cat().addPleatType('Amerikan', '2,5');
    expect(cat().addPleatType('', '3')).toBeNull();
    expect(cat().addPleatType('X', '0')).toBeNull();
    expect(cat().addPleatType("3'LÜ", '4')).toBeNull(); // aynı ad
    expect(cat().pleatTypes.map((p) => [p.name, p.ratio, p.sortIndex])).toEqual([
      ["3'lü", 3, 0],
      ['Amerikan', 2.5, 1],
    ]);
  });

  it('günceller (kendi adı çakışma değil), arşivler; arşivli ad yeniden kullanılabilir', () => {
    const id = cat().addPleatType("3'lü", '3')!;
    expect(cat().updatePleatType(id, "3'lü", '3,2')).toBe(true);
    expect(cat().pleatTypes[0].ratio).toBe(3.2);
    expect(cat().updatePleatType(id, '', '3')).toBe(false);

    expect(cat().archivePleatType(id, T1)).toBe(true);
    expect(cat().pleatTypes).toHaveLength(1);
    expect(cat().pleatTypes[0].archivedAt).toBe(T1);
    expect(cat().addPleatType("3'lü", '3')).not.toBeNull();
  });
});

describe('kumaş payı (F10)', () => {
  it('santim, 0 geçerli, null girilmedi, negatif reddedilir', () => {
    expect(cat().settings.fabricAllowanceCm).toBeNull();
    expect(cat().setFabricAllowance(20)).toBe(true);
    expect(cat().settings.fabricAllowanceCm).toBe(20);
    expect(cat().setFabricAllowance(0)).toBe(true);
    expect(cat().settings.fabricAllowanceCm).toBe(0);
    expect(cat().setFabricAllowance(-1)).toBe(false);
    expect(cat().settings.fabricAllowanceCm).toBe(0);
    expect(cat().setFabricAllowance(null)).toBe(true);
    expect(cat().settings.fabricAllowanceCm).toBeNull();
  });

  it('vergi bilgisi kırpılır, boş null; verilmezse dokunulmaz (P1)', () => {
    cat().setShopInfo({ name: 'A', address: '', phone: '', taxOffice: ' Osmangazi ', taxNumber: '0123456789' });
    expect(cat().settings).toMatchObject({ shopTaxOffice: 'Osmangazi', shopTaxNumber: '0123456789' });
    cat().setShopInfo({ name: 'B', address: '', phone: '' });
    expect(cat().settings).toMatchObject({ shopName: 'B', shopTaxOffice: 'Osmangazi', shopTaxNumber: '0123456789' });
    cat().setShopInfo({ name: 'B', address: '', phone: '', taxOffice: '', taxNumber: '  ' });
    expect(cat().settings).toMatchObject({ shopTaxOffice: null, shopTaxNumber: null, minPliseM2: null, minMechanicalM2: null, quantityRoundStep: null });
  });

  it('aynı değer yeni referans üretmez (gereksiz yazım yok)', () => {
    cat().setFabricAllowance(20);
    const before = cat().settings;
    cat().setFabricAllowance(20);
    expect(cat().settings).toBe(before);
  });
});

describe('firma bilgisi (PDF Belge B-a)', () => {
  it('varsayılan üç alan null', () => {
    expect(cat().settings.shopName).toBeNull();
    expect(cat().settings.shopAddress).toBeNull();
    expect(cat().settings.shopPhone).toBeNull();
  });

  it('kırpar, boş / boşluk -> null, "" saklanmaz', () => {
    cat().setShopInfo({ name: '  Yıldırım Perde  ', address: '   ', phone: '0532 111 22 33 ' });
    expect(cat().settings.shopName).toBe('Yıldırım Perde');
    expect(cat().settings.shopAddress).toBeNull();
    expect(cat().settings.shopPhone).toBe('0532 111 22 33');

    cat().setShopInfo({ name: '', address: 'Atatürk Cd. 5', phone: '' });
    expect(cat().settings.shopName).toBeNull();
    expect(cat().settings.shopAddress).toBe('Atatürk Cd. 5');
    expect(cat().settings.shopPhone).toBeNull();
  });

  it('pay ayarına dokunmaz; pay da firma bilgisine dokunmaz', () => {
    cat().setFabricAllowance(20);
    cat().setShopInfo({ name: 'A', address: 'B', phone: 'C' });
    expect(cat().settings.fabricAllowanceCm).toBe(20);
    cat().setFabricAllowance(25);
    expect(cat().settings).toEqual({ fabricAllowanceCm: 25, shopName: 'A', shopAddress: 'B', shopPhone: 'C', shopLogo: null, shopTaxOffice: null, shopTaxNumber: null, minPliseM2: null, minMechanicalM2: null, quantityRoundStep: null, ribbonSpacingCm: null, deliveryReminderDays: null });
  });

  it('vergi bilgisi kırpılır, boş null; verilmezse dokunulmaz (P1)', () => {
    cat().setShopInfo({ name: 'A', address: '', phone: '', taxOffice: ' Osmangazi ', taxNumber: '0123456789' });
    expect(cat().settings).toMatchObject({ shopTaxOffice: 'Osmangazi', shopTaxNumber: '0123456789' });
    cat().setShopInfo({ name: 'B', address: '', phone: '' });
    expect(cat().settings).toMatchObject({ shopName: 'B', shopTaxOffice: 'Osmangazi', shopTaxNumber: '0123456789' });
    cat().setShopInfo({ name: 'B', address: '', phone: '', taxOffice: '', taxNumber: '  ' });
    expect(cat().settings).toMatchObject({ shopTaxOffice: null, shopTaxNumber: null, minPliseM2: null, minMechanicalM2: null, quantityRoundStep: null });
  });

  it('aynı değer yeni referans üretmez (gereksiz yazım yok)', () => {
    cat().setShopInfo({ name: 'A', address: '', phone: '' });
    const before = cat().settings;
    cat().setShopInfo({ name: ' A ', address: '  ', phone: '' });
    expect(cat().settings).toBe(before);
  });
});

describe('firma logosu (Logo contract)', () => {
  const PNG = 'data:image/png;base64,iVBORw0KGgo=';
  const info = { name: 'A', address: 'B', phone: 'C' };

  it('varsayılan null; set ve kaldırma', () => {
    expect(cat().settings.shopLogo).toBeNull();
    cat().setShopInfo({ ...info, logo: PNG });
    expect(cat().settings.shopLogo).toBe(PNG);
    cat().setShopInfo({ ...info, logo: null });
    expect(cat().settings.shopLogo).toBeNull();
  });

  it('logo verilmezse mevcut logo kalır', () => {
    cat().setShopInfo({ ...info, logo: PNG });
    cat().setShopInfo({ name: 'Yeni', address: 'B', phone: 'C' });
    expect(cat().settings.shopName).toBe('Yeni');
    expect(cat().settings.shopLogo).toBe(PNG);
  });

  it('PNG data URI olmayan değer saklanmaz', () => {
    cat().setShopInfo({ ...info, logo: 'data:image/jpeg;base64,AAAA' });
    expect(cat().settings.shopLogo).toBeNull();
    cat().setShopInfo({ ...info, logo: 'https://x.test/a.png' });
    expect(cat().settings.shopLogo).toBeNull();
    cat().setShopInfo({ ...info, logo: 'data:image/png;base64,' });
    expect(cat().settings.shopLogo).toBeNull();
  });

  it('aynı logo yeni referans üretmez', () => {
    cat().setShopInfo({ ...info, logo: PNG });
    const before = cat().settings;
    cat().setShopInfo({ ...info, logo: PNG });
    expect(cat().settings).toBe(before);
  });
});

describe('sözleşme maddeleri', () => {
  const live = () => liveClauses(cat().contractClauses);

  it('ekler: metin kırpılır, boş metin saklanmaz, sona eklenir, çok satırlı metin korunur', () => {
    expect(cat().addContractClause('   ')).toBeNull();
    expect(cat().addContractClause('')).toBeNull();
    expect(cat().contractClauses).toEqual([]);

    const first = cat().addContractClause('  Teslim süresi 20 gündür.  ')!;
    const second = cat().addContractClause('Birinci satır\nİkinci satır')!;
    expect(cat().contractClauses).toEqual([
      { id: first, sortIndex: 0, text: 'Teslim süresi 20 gündür.', archivedAt: null },
      { id: second, sortIndex: 1, text: 'Birinci satır\nİkinci satır', archivedAt: null },
    ]);
  });

  it('günceller: kırpar, boş metni ve bilinmeyen maddeyi reddeder, sıra değişmez', () => {
    const a = cat().addContractClause('A')!;
    const b = cat().addContractClause('B')!;

    expect(cat().updateContractClause(a, '  A2 ')).toBe(true);
    expect(cat().updateContractClause(a, '   ')).toBe(false);
    expect(cat().updateContractClause('yok', 'X')).toBe(false);
    expect(live().map((clause) => [clause.id, clause.text])).toEqual([
      [a, 'A2'],
      [b, 'B'],
    ]);
  });

  it('siler = arşiv: archivedAt dolar, kayıt kalır, sonraki maddelerin numarası kayar, tekrar silmek damgayı değiştirmez', () => {
    const a = cat().addContractClause('A')!;
    const b = cat().addContractClause('B')!;
    const c = cat().addContractClause('C')!;

    expect(cat().removeContractClause(b, T0)).toBe(true);
    expect(cat().contractClauses).toHaveLength(3);
    expect(cat().contractClauses.find((clause) => clause.id === b)!.archivedAt).toBe(T0);
    // Numara sıradan türer: 1 = A, 2 = C.
    expect(live().map((clause) => clause.id)).toEqual([a, c]);

    expect(cat().removeContractClause(b, T1)).toBe(true);
    expect(cat().contractClauses.find((clause) => clause.id === b)!.archivedAt).toBe(T0);
    expect(cat().removeContractClause('yok')).toBe(false);
  });

  it('yeni madde arşivlilerden sonra gelir (sıra boşluğu doldurulmaz)', () => {
    cat().addContractClause('A');
    const b = cat().addContractClause('B')!;
    cat().removeContractClause(b);
    const c = cat().addContractClause('C')!;
    expect(cat().contractClauses.find((clause) => clause.id === c)!.sortIndex).toBe(2);
  });
});

describe('kurdele aralığı (Teslim Revize AI)', () => {
  it('boş doğar; yazılır, kaldırılır (null), sıfır ve negatif reddedilir; diğer ayarlara dokunmaz', () => {
    expect(cat().settings.ribbonSpacingCm).toBeNull();
    cat().setFabricAllowance(20);

    expect(cat().setRibbonSpacingCm(20)).toBe(true);
    expect(cat().settings.ribbonSpacingCm).toBe(20);
    expect(cat().setRibbonSpacingCm(0)).toBe(false);
    expect(cat().setRibbonSpacingCm(-1)).toBe(false);
    expect(cat().setRibbonSpacingCm(Number.NaN)).toBe(false);
    expect(cat().settings.ribbonSpacingCm).toBe(20);

    const before = cat().settings;
    expect(cat().setRibbonSpacingCm(20)).toBe(true);
    expect(cat().settings).toBe(before);

    expect(cat().setRibbonSpacingCm(null)).toBe(true);
    expect(cat().settings.ribbonSpacingCm).toBeNull();
    expect(cat().settings.fabricAllowanceCm).toBe(20);
  });
});

describe('miktar kuralları (Teslim Revize V1)', () => {
  it('boş doğar (hazır değer yok); yazılır, kaldırılır (null), sıfır ve negatif reddedilir', () => {
    expect(cat().settings).toMatchObject({ minPliseM2: null, minMechanicalM2: null, quantityRoundStep: null });

    expect(cat().setMinPliseM2(1)).toBe(true);
    expect(cat().setMinMechanicalM2(0.8)).toBe(true);
    expect(cat().setQuantityRoundStep(0.1)).toBe(true);
    expect(cat().settings).toMatchObject({ minPliseM2: 1, minMechanicalM2: 0.8, quantityRoundStep: 0.1 });

    // Sıfır, negatif, sonlu olmayan: reddedilir, ayar değişmez.
    expect(cat().setMinPliseM2(0)).toBe(false);
    expect(cat().setMinMechanicalM2(-1)).toBe(false);
    expect(cat().setQuantityRoundStep(Number.NaN)).toBe(false);
    expect(cat().settings).toMatchObject({ minPliseM2: 1, minMechanicalM2: 0.8, quantityRoundStep: 0.1 });

    // Sil = boşalt: null, sıfır değil.
    expect(cat().setMinPliseM2(null)).toBe(true);
    expect(cat().settings.minPliseM2).toBeNull();
    expect(cat().settings).toMatchObject({ minMechanicalM2: 0.8, quantityRoundStep: 0.1 });
  });

  it('aynı değer no-op (ayar nesnesi yenilenmez); diğer ayarlara dokunmaz', () => {
    cat().setFabricAllowance(20);
    cat().setQuantityRoundStep(0.1);
    const before = cat().settings;
    expect(cat().setQuantityRoundStep(0.1)).toBe(true);
    expect(cat().settings).toBe(before);
    cat().setMinPliseM2(1);
    expect(cat().settings.fabricAllowanceCm).toBe(20);
  });
});
