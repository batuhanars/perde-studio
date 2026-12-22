import {
  areSameBrandNames,
  areSimilarKeys,
  brandChoices,
  brandFabricCount,
  brandKey,
  findExistingBrand,
  findSimilarBrands,
  modelSuggestions,
  planBrandMerge,
  suspectBrandGroups,
  type Brand,
  type MergeFabricLike,
} from './brand';

// Bu liste `supabase/tests/brands.test.sql` 1a-1i ile aynı örnekleri taşır: iki dilde aynı sonuç.
describe('brandKey (bulutta app.brand_key ile birebir)', () => {
  it.each([
    ['Dowry Art', 'dowryart'],
    ['DowryArt', 'dowryart'],
    ['dowryart', 'dowryart'],
    ['Taç', 'tac'],
    ['Tac', 'tac'],
    ['TAÇ', 'tac'],
    ['A-OK', 'aok'],
    ['AOK', 'aok'],
    ['Aok', 'aok'],
    ['Winplus', 'winplus'],
    ['WinPlus', 'winplus'],
    ['Mercan 50', 'mercan50'],
    ['IŞIK', 'isik'],
    ['ışık', 'isik'],
    ['İpek', 'ipek'],
    ['Öz Güneş Ürün', 'ozgunesurun'],
    ['', ''],
    ['   ', ''],
    ['---', ''],
  ])('%j -> %j', (input, expected) => {
    expect(brandKey(input)).toBe(expected);
  });

  it('aynı anahtarı veren yazılışlar', () => {
    expect(brandKey('Dowry Art')).toBe(brandKey('DowryArt'));
    expect(brandKey('WinPlus')).toBe(brandKey('Winplus'));
    expect(brandKey('A-OK')).toBe(brandKey('aok'));
  });
});

const T = '2026-12-01T10:00:00.000Z';
const brand = (id: string, name: string, over: Partial<Brand> = {}): Brand => ({
  id,
  name,
  supplierName: null,
  phone: null,
  email: null,
  address: null,
  note: null,
  createdAt: T,
  archivedAt: null,
  ...over,
});
const fab = (id: string, brandName: string, brandId: string | null, model: string, over: Partial<MergeFabricLike> = {}): MergeFabricLike => ({
  id,
  category: 'fabric',
  brand: brandName,
  brandId,
  model,
  color: null,
  unit: 'mt',
  createdAt: T,
  archivedAt: null,
  ...over,
});

describe('zaten var / benzer (Teslim BC §1)', () => {
  it('zaten var: büyük/küçük harf, boşluk, tire, Türkçe harf farkı yok sayılır', () => {
    expect(areSameBrandNames('Dowry Art', 'DowryArt')).toBe(true);
    expect(areSameBrandNames('Taç', 'Tac')).toBe(true);
    expect(areSameBrandNames('A-OK', 'Aok')).toBe(true);
    expect(areSameBrandNames('Perdekor', 'Perekor')).toBe(false);
    expect(areSameBrandNames('---', '...')).toBe(false); // boş anahtar eşleşmez
  });

  it('benzer: tek harf farkı, yalnız iki anahtar da 5+ karakterse', () => {
    expect(areSimilarKeys(brandKey('Perdekor'), brandKey('Perekor'))).toBe(true); // silme
    expect(areSimilarKeys('perdekor', 'perdekot')).toBe(true); // değiştirme
    expect(areSimilarKeys('perdekor', 'perdekork')).toBe(true); // ekleme
    expect(areSimilarKeys('nona', 'nova')).toBe(false); // 4 harf
    expect(areSimilarKeys('nonas', 'novas')).toBe(true); // 5 harf
    expect(areSimilarKeys('abcde', 'abcd')).toBe(false); // biri 4 harf
    expect(areSimilarKeys('perdekor', 'perdekor')).toBe(false); // eşit "benzer" değil, "zaten var"
    expect(areSimilarKeys('perdekor', 'perdexxr')).toBe(false); // iki fark
  });

  it('findExistingBrand en eski kaydı verir; findSimilarBrands "zaten var" olanı saymaz', () => {
    const list = [brand('b2', 'Dowry Art', { createdAt: '2026-12-02T00:00:00.000Z' }), brand('b1', 'DowryArt'), brand('b3', 'Perdekor')];
    expect(findExistingBrand(list, 'dowry-art')?.id).toBe('b1');
    expect(findExistingBrand(list, 'Başka')).toBeUndefined();
    expect(findExistingBrand(list, '  ')).toBeUndefined();
    expect(findSimilarBrands(list, 'Perekor').map((b) => b.id)).toEqual(['b3']);
    expect(findSimilarBrands(list, 'Perdekor')).toEqual([]);
  });
});

describe('brandChoices (combo, §2)', () => {
  const list = [brand('b1', 'Taç'), brand('b2', 'Dowry Art'), brand('b3', 'Perdekor'), brand('b4', 'Aksu')];

  it('boş sorgu: hepsi ada göre, yeni marka satırı yok', () => {
    const choices = brandChoices(list, '');
    expect(choices.matches.map((b) => b.name)).toEqual(['Aksu', 'Dowry Art', 'Perdekor', 'Taç']);
    expect(choices.canCreate).toBe(false);
  });

  it('"dowry" yazınca "Dowry Art" süzülür; eşleşen yoksa Yeni marka satırı çıkar', () => {
    const partial = brandChoices(list, 'dowry');
    expect(partial.matches.map((b) => b.name)).toEqual(['Dowry Art']);
    expect(partial.existing).toBeNull();
    expect(partial.canCreate).toBe(true);
    expect(partial.newName).toBe('dowry');
  });

  it('tam eşleşme: Yeni marka satırı ÇIKMAZ, eşleşen başta, benzer uyarısı yok', () => {
    const exact = brandChoices(list, 'DowryArt');
    expect(exact.existing?.id).toBe('b2');
    expect(exact.canCreate).toBe(false);
    expect(exact.matches[0].id).toBe('b2');
    expect(exact.similar).toEqual([]);
    expect(brandChoices(list, 'tac').existing?.name).toBe('Taç');
  });

  it('benzer ad: Yeni marka satırı çıkar ve benzer marka bildirilir', () => {
    const similar = brandChoices(list, 'Perekor');
    expect(similar.canCreate).toBe(true);
    expect(similar.similar.map((b) => b.name)).toEqual(['Perdekor']);
  });
});

describe('suspectBrandGroups (§1.4)', () => {
  it('perdecinin çiftleri: Taç/Tac, Dowry Art/DowryArt, A-OK/Aok, Perdekor/Perekor; tek kalanlar gruba girmez', () => {
    const list = [
      brand('1', 'Taç'),
      brand('2', 'Tac'),
      brand('3', 'Dowry Art'),
      brand('4', 'DowryArt'),
      brand('5', 'A-OK'),
      brand('6', 'Aok'),
      brand('7', 'Perdekor'),
      brand('8', 'Perekor'),
      brand('9', 'Aksu'),
    ];
    const groups = suspectBrandGroups(list).map((group) => group.map((b) => b.id).sort());
    expect(groups).toEqual(expect.arrayContaining([['1', '2'], ['3', '4'], ['5', '6'], ['7', '8']]));
    expect(groups).toHaveLength(4);
  });

  it('bağlı bileşen: A~B, B~C ise üçü tek grup', () => {
    const list = [brand('1', 'Perdekor'), brand('2', 'Perekor'), brand('3', 'Perekorx')];
    expect(suspectBrandGroups(list)).toHaveLength(1);
    expect(suspectBrandGroups(list)[0]).toHaveLength(3);
  });

  it('bozuk anahtarlı ya da tek marka grup üretmez', () => {
    expect(suspectBrandGroups([brand('1', '---'), brand('2', '...')])).toEqual([]);
    expect(suspectBrandGroups([brand('1', 'Taç')])).toEqual([]);
  });
});

describe('planBrandMerge (§4)', () => {
  const brands = [brand('k', 'Taç', { phone: '0500' }), brand('m', 'Tac', { supplierName: 'Tedarik A', phone: '0999', note: 'n' }), brand('x', 'Başka')];
  const AT = '2026-12-22T09:00:00.000Z';

  it('katılan kayıtlar kalan marka kimliğine ve adına taşınır; başka marka dokunulmaz; sipariş girdisi yok', () => {
    const fabrics = [fab('f1', 'Taç', 'k', 'Gold'), fab('f2', 'Tac', 'm', 'Silver'), fab('f3', 'Başka', 'x', 'Gold')];
    const plan = planBrandMerge({ brands, fabrics, keepId: 'k', mergeIds: ['m'], at: AT })!;
    expect(plan.fabrics.map((f) => [f.id, f.brandId, f.brand, f.archivedAt])).toEqual([['f2', 'k', 'Taç', null]]);
    expect(plan.moveCount).toBe(1); // yalnız katılan markanın kaydı (f2); kalanın f1'i sayılmaz
    expect(plan.removedBrandIds).toEqual(['m']);
    expect(plan.twins).toEqual([]);
  });

  it('tedarikçi alanı: kalanın boşu katılandan dolar, çakışmada kalan kazanır', () => {
    const plan = planBrandMerge({ brands, fabrics: [], keepId: 'k', mergeIds: ['m'], at: AT })!;
    expect(plan.keep).toMatchObject({ id: 'k', name: 'Taç', supplierName: 'Tedarik A', phone: '0500', note: 'n', email: null });
  });

  it('ikiz kayıt: yeni olan arşive gider, eskisi kalır; önizlemede listelenir', () => {
    const fabrics = [
      fab('old', 'Taç', 'k', 'Blackout', { color: 'Beyaz', createdAt: '2026-10-01T00:00:00.000Z' }),
      fab('new', 'Tac', 'm', 'blackout', { color: 'beyaz', createdAt: '2026-11-01T00:00:00.000Z' }),
    ];
    const plan = planBrandMerge({ brands, fabrics, keepId: 'k', mergeIds: ['m'], at: AT })!;
    expect(plan.fabrics.map((f) => [f.id, f.archivedAt])).toEqual([['new', AT]]);
    expect(plan.twins).toEqual([{ label: 'Taç · blackout · beyaz', count: 1 }]);
  });

  it('en eski katılan markadaysa o kalır, kalan markadaki yeni olan arşive gider (kimlik: en eski canlı)', () => {
    const fabrics = [
      fab('a', 'Taç', 'k', 'Gold', { createdAt: '2026-11-01T00:00:00.000Z' }),
      fab('b', 'Tac', 'm', 'Gold', { createdAt: '2026-10-01T00:00:00.000Z' }),
    ];
    const plan = planBrandMerge({ brands, fabrics, keepId: 'k', mergeIds: ['m'], at: AT })!;
    expect(plan.fabrics.map((f) => [f.id, f.brandId, f.archivedAt])).toEqual([
      ['a', 'k', AT],
      ['b', 'k', null],
    ]);
  });

  it('farklı katalog sekmesi ya da birim ikiz sayılmaz; zaten arşivli ikize dokunulmaz', () => {
    const fabrics = [
      fab('a', 'Taç', 'k', 'Gold'),
      fab('b', 'Tac', 'm', 'Gold', { category: 'accessory' }),
      fab('c', 'Tac', 'm', 'Gold', { unit: 'm2' }),
      fab('d', 'Tac', 'm', 'Gold', { archivedAt: '2026-11-15T00:00:00.000Z' }),
    ];
    const plan = planBrandMerge({ brands, fabrics, keepId: 'k', mergeIds: ['m'], at: AT })!;
    expect(plan.twins).toEqual([]);
    expect(plan.fabrics.every((f) => f.archivedAt === null || f.id === 'd')).toBe(true);
    expect(plan.fabrics.find((f) => f.id === 'd')?.archivedAt).toBe('2026-11-15T00:00:00.000Z');
  });

  it('üçlü birleştirme: iki katılan, sırayla doldurma ve taşıma', () => {
    const triple = [...brands, brand('z', 'TAÇ', { email: 'a@b.c' })];
    const fabrics = [fab('f1', 'Tac', 'm', 'A'), fab('f2', 'TAÇ', 'z', 'B')];
    const plan = planBrandMerge({ brands: triple, fabrics, keepId: 'k', mergeIds: ['m', 'z'], at: AT })!;
    expect(plan.removedBrandIds).toEqual(['m', 'z']);
    expect(plan.fabrics.map((f) => f.id)).toEqual(['f1', 'f2']);
    expect(plan.keep.email).toBe('a@b.c');
  });

  it('bağı henüz olmayan (brandId null) kayıt metin adıyla eşleşirse taşınır', () => {
    const plan = planBrandMerge({ brands, fabrics: [fab('f', 'tac', null, 'Gold')], keepId: 'k', mergeIds: ['m'], at: AT })!;
    expect(plan.fabrics.map((f) => [f.id, f.brandId])).toEqual([['f', 'k']]);
  });

  it('geçersiz seçim null verir', () => {
    expect(planBrandMerge({ brands, fabrics: [], keepId: 'yok', mergeIds: ['m'], at: AT })).toBeNull();
    expect(planBrandMerge({ brands, fabrics: [], keepId: 'k', mergeIds: [], at: AT })).toBeNull();
    expect(planBrandMerge({ brands, fabrics: [], keepId: 'k', mergeIds: ['k'], at: AT })).toBeNull();
    expect(planBrandMerge({ brands, fabrics: [], keepId: 'k', mergeIds: ['yok'], at: AT })).toBeNull();
  });
});

describe('modelSuggestions / brandFabricCount (§3)', () => {
  const k = brand('k', 'D8');
  const fabrics = [
    fab('1', 'D8', 'k', 'Roma'),
    fab('2', 'D8', 'k', 'roma', { archivedAt: T }),
    fab('3', 'D8', 'k', 'Atlas'),
    fab('4', 'D8', null, 'Zeta'),
    fab('5', 'Başka', 'x', 'Hiç'),
    fab('6', 'D8', 'k', 'Aksesuar', { category: 'accessory' }),
  ];

  it('markanın modelleri tekrarsız ve ada göre (arşivli dahil); marka yoksa öneri yok', () => {
    expect(modelSuggestions(fabrics, k)).toEqual(['Aksesuar', 'Atlas', 'Roma', 'Zeta']);
    expect(modelSuggestions(fabrics, k, 'fabric')).toEqual(['Atlas', 'Roma', 'Zeta']);
    expect(modelSuggestions(fabrics, null)).toEqual([]);
  });

  it('kayıt sayısı', () => {
    expect(brandFabricCount(fabrics, k)).toBe(5);
  });
});

describe('planBrandMerge önizleme sayısı (Teslim BD)', () => {
  it('TabletBB(1) + TabletBX(1): kalan TabletBB iken 1, kalan TabletBX iken de 1', () => {
    const list = [brand('a', 'TabletBB'), brand('b', 'TabletBX')];
    const fabrics = [fab('f1', 'TabletBB', 'a', 'M1'), fab('f2', 'TabletBX', 'b', 'M2')];
    expect(planBrandMerge({ brands: list, fabrics, keepId: 'a', mergeIds: ['b'], at: T })!.moveCount).toBe(1);
    expect(planBrandMerge({ brands: list, fabrics, keepId: 'b', mergeIds: ['a'], at: T })!.moveCount).toBe(1);
  });
});
