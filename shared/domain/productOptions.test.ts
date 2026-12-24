import {
  defaultOptions,
  driveAddonName,
  driveAllowsChain,
  driveChipSelected,
  driveChipTap,
  driveChoices,
  driveSideTitle,
  jaluziVariants,
  mergeOptions,
  needsPower,
  needsSide,
  normalizeOptions,
  optionsSummary,
  trimSwitchOn,
  parseProductOptions,
  sameOptions,
  serializeProductOptions,
  type JaluziOptions,
  type SlatColor,
} from './productOptions';
import { syncDriveAddon } from './layerAddons';
import { canHaveChain, createFon, createGuneslik, createMechanical, createRustik, createTul, createWallpaper, effectiveChainSide } from './product';
import type { JaluziLayer, MechanicalLayer, PliseLayer, ProductLayer, StorLayer } from './types';

/** Teslim Revize L4: seçenek modeli kuralları. */
const jaluzi = (options: Partial<JaluziOptions>): JaluziLayer => {
  const layer = createMechanical('jaluzi') as JaluziLayer;
  return { ...layer, options: { ...layer.options, ...options } };
};

describe('kural tablosu', () => {
  it('jaluzi türleri: metal 16/25/50 mm, ahşap 16/25/50/65 mm, kumaş Fiberglas/Picasso/Silüet', () => {
    expect(jaluziVariants('metal')).toEqual(['16 mm', '25 mm', '50 mm']);
    expect(jaluziVariants('wood')).toEqual(['16 mm', '25 mm', '50 mm', '65 mm']);
    expect(jaluziVariants('fabric')).toEqual(['Fiberglas', 'Picasso', 'Silüet']);
    expect(jaluziVariants(null)).toEqual([]);
  });

  it('çalışma şekli seçenekleri (Revize Q): jaluzi malzemeden bağımsız dört; stor/dikey stor/zebra manuel + motor (zebra Revize AD)', () => {
    for (const material of [null, 'metal', 'wood', 'fabric'] as const) {
      expect(driveChoices(jaluzi({ material }))).toEqual(['manual', 'reducer', 'motor']);
    }
    for (const type of ['stor', 'dikey_stor', 'zebra', 'tul_stor'] as const) expect(driveChoices(createMechanical(type))).toEqual(['manual', 'motor']);
    for (const layer of [createTul(), createFon('left'), createGuneslik(), createRustik(), createWallpaper(), createMechanical('plise')]) {
      expect(driveChoices(layer)).toEqual([]);
    }
  });

  it('motor tipi yalnız motorda, yön redüktör/motorda gerekir (Revize U1)', () => {
    expect([needsPower('manual'), needsPower('reducer'), needsPower('motor'), needsPower(null)]).toEqual([false, false, true, false]);
    expect([needsSide('manual'), needsSide('reducer'), needsSide('motor'), needsSide(null)]).toEqual([false, true, true, false]);
  });

  it('fon rengi serbest hex: yazılır, okunur, eski palet değeri de aynı alanda; özet metninde yok', () => {
    for (const hex of ['#12AB9C', '#6D1F2F']) {
      const fon = mergeOptions('fon', defaultOptions('fon'), { color: hex });
      expect(parseProductOptions('fon', serializeProductOptions('fon', fon)).color).toBe(hex);
      expect(optionsSummary({ ...createFon('left'), options: fon })).toBeNull();
    }
  });
});

describe('Manuel çipi (Teslim Revize AI)', () => {
  it('çipler driveChoices (Manuel dahil); null ve manual ikisi de Manuel seçili görünür', () => {
    expect(driveChoices(jaluzi({ material: 'wood' }))).toEqual(['manual', 'reducer', 'motor']);
    expect(driveChoices(createMechanical('stor'))).toEqual(['manual', 'motor']);
    expect(driveChipSelected(null)).toBe('manual');
    expect(driveChipSelected('manual')).toBe('manual');
    expect(driveChipSelected('motor')).toBe('motor');
    expect(driveChipSelected('reducer')).toBe('reducer');
  });

  it('dokunma: seçili Motor / Redüktör ve Manuel manual yazar; seçili Manuele dokunmak değişiklik yapmaz', () => {
    expect(driveChipTap('motor', 'motor')).toBe('manual');
    expect(driveChipTap('reducer', 'reducer')).toBe('manual');
    expect(driveChipTap('motor', 'manual')).toBe('manual');
    expect(driveChipTap(null, 'manual')).toBeNull();
    expect(driveChipTap('manual', 'manual')).toBeNull();
    expect(driveChipTap(null, 'motor')).toBe('motor');
    expect(driveChipTap('manual', 'reducer')).toBe('reducer');
    expect(driveChipTap('motor', 'reducer')).toBe('reducer');
  });

  it('motordan manuele geçince güç ve yön sıfırlanır; özet Manuel yazmaz, Zincir Sağ yazar', () => {
    const motor = mergeOptions('stor', defaultOptions('stor'), { drive: { kind: 'motor', power: 'electric', side: 'left' } });
    const manual = mergeOptions('stor', motor, { drive: { kind: 'manual' } });
    expect(manual.drive).toEqual({ kind: 'manual', power: null, side: null });
    const layer = { ...(createMechanical('stor') as StorLayer), options: manual, chainSide: 'right' as const };
    expect(optionsSummary(layer)).toBe('Zincir Sağ');
    expect(optionsSummary(layer)).not.toContain('Manuel');
  });
});

describe('trimSwitchOn (Teslim Revize AI)', () => {
  it('kayıtlı yön açık görünür; yönsüz yalnız bekleme durumunda açık; varsayılan fonda üç süs kapalı ve veri yazılmamış', () => {
    expect(trimSwitchOn('left', false)).toBe(true);
    expect(trimSwitchOn('right', false)).toBe(true);
    expect(trimSwitchOn(null, true)).toBe(true);
    expect(trimSwitchOn(null, false)).toBe(false);
    expect(defaultOptions('fon')).toMatchObject({ border: null, fringe: null, pompom: null });
  });
});

describe('normalizeOptions', () => {
  it('geçersiz alt seçimleri temizler: tür malzemeye, çalışma şekli türe, güç ve yön çalışma şekline uymalı', () => {
    const base = defaultOptions('jaluzi');
    const wood = { ...base, material: 'wood' as const, variant: '65 mm', drive: { kind: 'motor' as const, power: 'electric' as const, side: 'left' as const } };
    expect(normalizeOptions('jaluzi', wood)).toEqual(wood);
    // Revize Q: metalde de çalışma şekli korunur; uymayan tür yine temizlenir.
    expect(normalizeOptions('jaluzi', { ...wood, material: 'metal' })).toMatchObject({ variant: null, drive: { kind: 'motor', power: 'electric', side: 'left' } });
    // Eski kayıt: ahşap + 25 mm okunur, korunur.
    const legacy = { ...base, material: 'wood' as const, variant: '25 mm' };
    expect(normalizeOptions('jaluzi', legacy)).toEqual(legacy);
    expect(parseProductOptions('jaluzi', serializeProductOptions('jaluzi', legacy))).toMatchObject({ material: 'wood', variant: '25 mm' });
    expect(optionsSummary(jaluzi(legacy))).toContain('25 mm');
    expect(normalizeOptions('jaluzi', { ...wood, material: 'fabric' })).toMatchObject({ variant: null, drive: { kind: 'motor', power: 'electric', side: 'left' } });
    expect(normalizeOptions('jaluzi', { ...wood, drive: { kind: 'manual', power: 'electric', side: 'left' } })).toMatchObject({ drive: { kind: 'manual', power: null, side: null } });
    expect(normalizeOptions('jaluzi', { ...wood, drive: { kind: 'reducer', power: 'electric', side: 'left' } })).toMatchObject({ drive: { kind: 'reducer', power: null, side: 'left' } });
    expect(normalizeOptions('stor', { ...defaultOptions('stor'), drive: { kind: 'reducer', power: null, side: 'left' } })).toMatchObject({ drive: { kind: null, power: null, side: null } });
  });
});

describe('mergeOptions: üst seçim değişince alt seçimler temizlenir', () => {
  it('malzeme değişince tür ve çalışma şekli sıfırlanır; aynı malzemeye dokunmak sıfırlamaz', () => {
    const wood = mergeOptions('jaluzi', defaultOptions('jaluzi'), { material: 'wood' });
    const chosen = mergeOptions('jaluzi', wood, { variant: '25 mm', drive: { kind: 'motor', power: 'rechargeable', side: 'right' } });
    expect(chosen).toMatchObject({ material: 'wood', variant: '25 mm', drive: { kind: 'motor', power: 'rechargeable', side: 'right' } });
    expect(mergeOptions('jaluzi', chosen, { material: 'wood' })).toEqual(chosen);
    // Ahşap -> kumaş: tür ve çalışma şekli sıfır (motor kumaşta da geçerli olsa bile).
    expect(mergeOptions('jaluzi', chosen, { material: 'fabric' })).toMatchObject({ material: 'fabric', variant: null, drive: { kind: null, power: null, side: null } });
    // Yama kendisi hem malzemeyi hem türü veriyorsa verilen kalır.
    expect(mergeOptions('jaluzi', chosen, { material: 'fabric', variant: 'Picasso' })).toMatchObject({ variant: 'Picasso' });
  });

  it('çalışma şekli değişince güç ve yön sıfırlanır', () => {
    const motor = mergeOptions('stor', defaultOptions('stor'), { drive: { kind: 'motor', power: 'electric', side: 'left' } });
    expect(motor.drive).toEqual({ kind: 'motor', power: 'electric', side: 'left' });
    expect(mergeOptions('stor', motor, { drive: { power: 'rechargeable' } }).drive).toEqual({ kind: 'motor', power: 'rechargeable', side: 'left' });
    expect(mergeOptions('stor', motor, { drive: { kind: 'manual' } }).drive).toEqual({ kind: 'manual', power: null, side: null });
    expect(mergeOptions('stor', motor, { drive: { kind: null } }).drive).toEqual({ kind: null, power: null, side: null });
  });

  it('diğer tipler yalnız verilen alanı değiştirir', () => {
    expect(mergeOptions('fon', defaultOptions('fon'), { color: '#6D1F2F', border: 'left' })).toMatchObject({ color: '#6D1F2F', border: 'left', gather: false, fringe: null });
    expect(mergeOptions('tul', defaultOptions('tul'), { gather: 'both' })).toEqual({ color: null, gather: 'both' });
    expect(mergeOptions('dikey_stor', defaultOptions('dikey_stor'), { opening: 'center', laser: true })).toMatchObject({ opening: 'center', laser: true });
    expect(mergeOptions('stor', defaultOptions('stor'), { slatCount: 7 })).toMatchObject({ slatCount: 7 });
  });
});

describe('saklama: JSON gidiş-dönüşü, bozuk veri', () => {
  it('kaydedilmemiş (null) ve varsayılana eşit seçenek NULL saklanır, geri varsayılan olarak okunur', () => {
    for (const type of ['tul', 'guneslik', 'fon', 'stor', 'dikey_stor', 'zebra', 'tul_stor', 'jaluzi', 'plise'] as const) {
      expect(serializeProductOptions(type, defaultOptions(type))).toBeNull();
      expect(parseProductOptions(type, null)).toEqual(defaultOptions(type));
    }
    expect(serializeProductOptions('rustik', null)).toBeNull();
    expect(parseProductOptions('duvar_kagidi', '{"a":1}')).toBeNull();
  });

  it('dolu seçenek gidiş-dönüşte aynı; anahtar sırası sabit', () => {
    const jaluziOptions = mergeOptions('jaluzi', defaultOptions('jaluzi'), {
      material: 'wood', variant: '25 mm', drive: { kind: 'motor', power: 'rechargeable', side: 'right' }, ribbon: true, zigil: false,
    });
    const text = serializeProductOptions('jaluzi', jaluziOptions)!;
    expect(parseProductOptions('jaluzi', text)).toEqual(jaluziOptions);
    // Anahtarları karışık yazılmış JSON aynı seçeneğe okunur ve aynı metne yazılır.
    const shuffled = JSON.stringify({ zigil: false, ribbon: true, drive: { side: 'right', power: 'rechargeable', kind: 'motor' }, variant: '25 mm', material: 'wood' });
    const parsed = parseProductOptions('jaluzi', shuffled)!;
    expect(sameOptions('jaluzi', parsed, jaluziOptions)).toBe(true);
    expect(serializeProductOptions('jaluzi', parsed)).toBe(text);

    const fon = mergeOptions('fon', defaultOptions('fon'), { color: '#3A78B5', gather: true, border: 'right', fringe: 'left', pompom: 'right' });
    expect(parseProductOptions('fon', serializeProductOptions('fon', fon))).toEqual(fon);
    const plise = { color: null, kind: 'double' as const, frameColor: 'Antrasit', pane: null };
    expect(parseProductOptions('plise', serializeProductOptions('plise', plise))).toEqual(plise);
  });

  it('stor çıta rengi (AY3): eski kayıt null okur, geçersiz değer null, geçerli korunur; özet metni', () => {
    expect(parseProductOptions('stor', '{"slatCount":2}')).toMatchObject({ slatColor: null, slatColorOther: null });
    expect(parseProductOptions('stor', '{"slatColor":"mor","slatColorOther":"  "}')).toMatchObject({ slatColor: null, slatColorOther: null });
    expect(parseProductOptions('stor', '{"slatColor":"anthracite"}')).toMatchObject({ slatColor: 'anthracite' });
    const stor = (slatCount: number, slatColor: SlatColor | null, slatColorOther: string | null) => {
      const base = createMechanical('stor', null);
      return { ...base, options: { ...(base as StorLayer).options, slatCount, slatColor, slatColorOther } } as ProductLayer;
    };
    expect(optionsSummary(stor(3, 'anthracite', null))).toBe('3 Çıta · Çıta: Antrasit');
    expect(optionsSummary(stor(2, 'other', 'Ceviz'))).toBe('2 Çıta · Çıta: Ceviz');
    expect(optionsSummary(stor(2, 'other', null))).toBe('2 Çıta · Çıta: Diğer');
    expect(optionsSummary(stor(2, 'other', '#7B4A2D'))).toBe('2 Çıta · Çıta: Diğer');
    expect(optionsSummary(stor(0, 'gold', null))).toBeNull();
  });

  it('bozuk ya da eksik veri varsayılana düşer, patlamaz', () => {
    for (const bad of ['', '{', 'null', '[]', '"x"', '12', 'undefined', '{"drive":5}']) {
      expect(parseProductOptions('stor', bad)).toEqual(defaultOptions('stor'));
    }
    expect(parseProductOptions('stor', '{"slatCount":-3,"laser":"evet","drive":{"kind":"jet"}}')).toEqual(defaultOptions('stor'));
    expect(parseProductOptions('stor', '{"slatCount":4.5}')).toEqual(defaultOptions('stor'));
    // Kısmen geçerli veri geçerli kısmını korur.
    expect(parseProductOptions('stor', '{"slatCount":12,"drive":{"kind":"motor","power":"???"}}')).toMatchObject({ slatCount: 12, drive: { kind: 'motor', power: null } });
    // Okunurken uymayan tür temizlenir; çalışma şekli malzemeden bağımsız korunur (Revize Q).
    expect(parseProductOptions('jaluzi', '{"material":"metal","variant":"65 mm","drive":{"kind":"motor"}}')).toMatchObject({ material: 'metal', variant: null, drive: { kind: 'motor' } });
  });
});

describe('N2: kurdele rengi', () => {
  const withRibbon = mergeOptions('jaluzi', defaultOptions('jaluzi'), { ribbon: true, ribbonColor: '#FFFFFF' });

  it('varsayılan null; ribbonColor içermeyen eski JSON null okunur, diğer alanlar korunur', () => {
    expect(defaultOptions('jaluzi')).toMatchObject({ ribbonColor: null });
    const old = '{"material":"wood","variant":"25 mm","drive":{"kind":"manual","power":null,"side":null},"ribbon":true,"zigil":true}';
    expect(parseProductOptions('jaluzi', old)).toMatchObject({ material: 'wood', variant: '25 mm', ribbon: true, zigil: true, ribbonColor: null });
  });

  it('gidiş-dönüş: renk korunur, anahtar ribbon hemen ardından; varsayılan jaluzi null metin', () => {
    const text = serializeProductOptions('jaluzi', withRibbon)!;
    expect(parseProductOptions('jaluzi', text)).toEqual(withRibbon);
    expect(Object.keys(JSON.parse(text)).indexOf('ribbonColor')).toBe(Object.keys(JSON.parse(text)).indexOf('ribbon') + 1);
    expect(serializeProductOptions('jaluzi', defaultOptions('jaluzi'))).toBeNull();
  });

  it('kurdele kapanınca renk gider; malzeme değişince korunur', () => {
    expect(mergeOptions('jaluzi', withRibbon, { ribbon: false })).toMatchObject({ ribbon: false, ribbonColor: null });
    expect(mergeOptions('jaluzi', withRibbon, { material: 'wood' })).toMatchObject({ ribbon: true, ribbonColor: '#FFFFFF' });
  });

  it('özet: renkli kurdele de yalnız Kurdele (renk metne girmez)', () => {
    expect(optionsSummary(jaluzi({ ribbon: true }))).toBe('Kurdele');
    expect(optionsSummary(jaluzi(withRibbon))).toBe('Kurdele');
  });
});

describe('optionsSummary', () => {
  it('jaluzi: "Ahşap · 25 mm · Motor · Şarjlı · Sağ · Kurdele · Zıgıl"', () => {
    const layer = jaluzi(mergeOptions('jaluzi', defaultOptions('jaluzi'), {
      material: 'wood', variant: '25 mm', drive: { kind: 'motor', power: 'rechargeable', side: 'right' }, ribbon: true, zigil: true,
    }));
    expect(optionsSummary(layer)).toBe('Ahşap · 25 mm · Motor · Şarjlı · Sağ · Kurdele · Zıgıl');
    expect(optionsSummary(jaluzi({ material: 'metal', variant: '16 mm', zigil: false }))).toBe('Metal · 16 mm');
    expect(optionsSummary(jaluzi({ material: 'metal', zigil: true }))).toBe('Metal · Zıgıl');
  });

  it('seçim yoksa ve seçeneği olmayan tiplerde null', () => {
    for (const layer of [createMechanical('jaluzi'), createMechanical('stor'), createMechanical('zebra'), createMechanical('dikey_stor'), createMechanical('plise'), createMechanical('tul_stor'), createTul(), createFon('left')]) {
      expect(optionsSummary(layer)).toBeNull();
    }
    for (const layer of [createGuneslik(), createRustik(), createWallpaper()]) expect(optionsSummary(layer)).toBeNull();
  });

  it('stor, zebra, dikey stor, plise, tül, fon', () => {
    const stor = { ...(createMechanical('stor') as StorLayer), options: { color: null, drive: { kind: 'motor' as const, power: 'automation' as const, side: 'left' as const }, jumboFrame: null, slatCount: 12, slatColor: null, slatColorOther: null, laser: true } };
    expect(optionsSummary(stor)).toBe('Motor · Otomasyon · Sol · 12 Çıta · Lazer Kesim');
    for (const [power, text] of [['rechargeable', 'Şarjlı'], ['electric', 'Elektrikli'], ['automation', 'Otomasyon']] as const) {
      expect(optionsSummary({ ...stor, options: { ...stor.options, drive: { kind: 'motor', power, side: 'right' } } })).toBe(`Motor · ${text} · Sağ · 12 Çıta · Lazer Kesim`);
    }
    const zebra = { ...createMechanical('zebra'), options: { drive: { kind: 'manual' as const, power: null, side: null } } } as MechanicalLayer;
    expect(optionsSummary(zebra)).toBeNull();
    const dikey = { ...createMechanical('dikey_stor'), options: { opening: 'center' as const, drive: { kind: 'motor' as const, power: 'rechargeable' as const, side: 'left' as const }, laser: false } } as MechanicalLayer;
    expect(optionsSummary(dikey)).toBe('Ortadan Açılır · Motor · Şarjlı · Sol');
    const plise = { ...(createMechanical('plise') as PliseLayer), options: { color: null, kind: 'double' as const, frameColor: 'Beyaz', pane: null } };
    expect(optionsSummary(plise)).toBe('Çiftli Sistem · Kasa: Beyaz');
    expect(optionsSummary({ ...createTul(), options: { color: null, gather: 'both' } })).toBe('Toplama Sol + Sağ');
    expect(optionsSummary({ ...createFon('left'), options: { color: '#6d1f2f', gather: true, border: 'left', fringe: 'right', pompom: null } })).toBe('Toplama · Bordür Sol · Saçak Sağ');
  });

  it('ek kalem adı: yalnız motorda; tip adın sonuna eklenir', () => {
    expect(driveAddonName({ kind: 'motor', power: 'rechargeable', side: null })).toBe('Motor · Şarjlı');
    expect(driveAddonName({ kind: 'motor', power: 'automation', side: 'left' })).toBe('Motor · Otomasyon');
    expect(driveAddonName({ kind: 'motor', power: null, side: null })).toBe('Motor');
    expect(driveAddonName({ kind: 'reducer', power: null, side: 'left' })).toBeNull();
    expect(driveAddonName({ kind: 'manual', power: null, side: null })).toBeNull();
  });

  it('Revize Q: malzemesiz jaluzide motor güçsüz ek kalem "Motor" açar; yön seçilebilir; eski güç özette basılır', () => {
    const before = jaluzi({});
    const after = { ...before, options: { ...before.options, drive: { kind: 'motor' as const, power: null, side: 'left' as const } } };
    const synced = syncDriveAddon(before, after);
    expect(synced.addons).toHaveLength(1);
    expect(synced.addons[0]).toMatchObject({ name: 'Motor', source: 'drive', unitPrice: null });
    expect(needsSide('motor')).toBe(true);
    expect(optionsSummary(after)).toBe('Motor · Sol');
    const legacy = jaluzi({ material: 'wood', variant: '25 mm', drive: { kind: 'motor', power: 'rechargeable', side: null } });
    expect(optionsSummary(legacy)).toBe('Ahşap · 25 mm · Motor · Şarjlı');
    expect(normalizeOptions('jaluzi', legacy.options)).toEqual(legacy.options);
  });
});

describe('motor tipi (Revize U1)', () => {
  it('eski automation kaydı motor + Otomasyon olur, yön korunur, gidiş-dönüş sabit', () => {
    const old = JSON.stringify({ material: 'wood', variant: '25 mm', drive: { kind: 'automation', power: 'electric', side: 'right' } });
    const parsed = parseProductOptions('jaluzi', old)!;
    expect(parsed.drive).toEqual({ kind: 'motor', power: 'automation', side: 'right' });
    const text = serializeProductOptions('jaluzi', parsed);
    expect(parseProductOptions('jaluzi', text)).toEqual(parsed);
    expect(serializeProductOptions('jaluzi', parseProductOptions('jaluzi', text)!)).toBe(text);
  });

  it('motor tipi manuelde ve redüktörde null olur; motorda kalır; çalışma şekli değişince sıfırlanır', () => {
    for (const kind of ['manual', 'reducer'] as const) {
      const parsed = parseProductOptions('stor', JSON.stringify({ drive: { kind, power: 'electric', side: 'left' } }));
      expect(parsed.drive.power).toBeNull();
    }
    const motor = parseProductOptions('jaluzi', JSON.stringify({ drive: { kind: 'motor', power: 'electric', side: null } }));
    expect(motor.drive.power).toBe('electric');
    const next = mergeOptions('jaluzi', motor, { drive: { kind: 'reducer' } });
    expect(next.drive.power).toBeNull();
    expect(mergeOptions('jaluzi', motor, { drive: { power: 'rechargeable' } }).drive).toMatchObject({ kind: 'motor', power: 'rechargeable' });
  });

  it('tip değişince ek kalem adı güncellenir, tutar korunur; Manuel kalemi siler', () => {
    const before = jaluzi({});
    const motor = { ...before, options: { ...before.options, drive: { kind: 'motor' as const, power: 'rechargeable' as const, side: null } } };
    const a = syncDriveAddon(before, motor) as JaluziLayer;
    expect(a.addons[0].name).toBe('Motor · Şarjlı');
    const priced = { ...a, addons: a.addons.map((x) => ({ ...x, unitPrice: 1500 })) } as typeof a;
    const auto = { ...priced, options: { ...priced.options, drive: { kind: 'motor' as const, power: 'automation' as const, side: null } } };
    const b = syncDriveAddon(priced, auto) as JaluziLayer;
    expect(b.addons).toHaveLength(1);
    expect(b.addons[0]).toMatchObject({ name: 'Motor · Otomasyon', unitPrice: 1500 });
    const manual = { ...b, options: { ...b.options, drive: { kind: 'manual' as const, power: null, side: null } } };
    expect(syncDriveAddon(b, manual).addons).toEqual([]);
  });
});

describe('zincir etkisi (L4)', () => {
  it('zincir yalnız çalışma şekli seçilmemiş ya da manuelken okunur; saklı yön silinmez', () => {
    const stor = { ...(createMechanical('stor') as StorLayer), chainSide: 'right' as const };
    expect(effectiveChainSide(stor)).toBe('right');
    const manual = { ...stor, options: { ...stor.options, drive: { kind: 'manual' as const, power: null, side: null } } };
    expect(effectiveChainSide(manual)).toBe('right');
    const motor = { ...stor, options: { ...stor.options, drive: { kind: 'motor' as const, power: null, side: null } } };
    expect(effectiveChainSide(motor)).toBeNull();
    expect(motor.chainSide).toBe('right'); // saklı değer dokunulmadı
    expect(canHaveChain(motor)).toBe(false);
  });

  it('metal jaluzide çalışma şekli yok, zincir kalır; plise ve tül zincirsiz; tül stor zincirli', () => {
    const metal = { ...jaluzi({ material: 'metal' }), chainSide: 'left' as const };
    expect(effectiveChainSide(metal)).toBe('left');
    expect(effectiveChainSide({ ...createMechanical('plise'), chainSide: 'left' } as MechanicalLayer)).toBeNull();
    expect(effectiveChainSide({ ...createMechanical('tul_stor'), chainSide: 'right' } as MechanicalLayer)).toBe('right');
    const redu = { ...jaluzi({ material: 'wood', drive: { kind: 'reducer', power: null, side: 'right' } }), chainSide: 'left' as const };
    expect(effectiveChainSide(redu)).toBeNull();
  });
});

describe('yön başlığı ve zincir yönü özeti (Revize T2)', () => {
  it('driveSideTitle: manuel/seçilmemiş Zincir, motor Motor, redüktör Redüktör', () => {
    expect(driveSideTitle(null)).toBe('Zincir Yönü');
    expect(driveSideTitle('manual')).toBe('Zincir Yönü');
    expect(driveSideTitle('motor')).toBe('Motor Yönü');
    expect(driveSideTitle('reducer')).toBe('Redüktör Yönü');
  });

  it('zebrada motor seçimi normalize ile düşmez (Revize AD)', () => {
    const parsed = parseProductOptions('zebra', JSON.stringify({ drive: { kind: 'motor', power: 'electric', side: 'left' } }));
    expect(parsed.drive).toEqual({ kind: 'motor', power: 'electric', side: 'left' });
  });

  it('zebrada motor: ek kalem açılır, manuele geçince silinir; özet Motor · Şarjlı · Sol', () => {
    const zebra = createMechanical('zebra') as MechanicalLayer & { type: 'zebra' };
    const options = mergeOptions('zebra', zebra.options, { drive: { kind: 'motor', power: 'rechargeable', side: 'left' } });
    const motor = syncDriveAddon(zebra, { ...zebra, options });
    expect(motor.addons.filter((addon) => addon.source === 'drive')).toHaveLength(1);
    expect(optionsSummary(motor)).toBe('Motor · Şarjlı · Sol');
    const back = { ...motor, options: mergeOptions('zebra', options, { drive: { kind: 'manual' } }) } as typeof motor;
    expect(syncDriveAddon(motor, back).addons.filter((addon) => addon.source === 'drive')).toHaveLength(0);
  });

  it('optionsSummary: zincir yönü yalnız manuel/seçilmemişken, çalışma şeklinden sonra', () => {
    const stor = { ...(createMechanical('stor') as StorLayer), chainSide: 'right' as const };
    expect(optionsSummary(stor)).toBe('Zincir Sağ');
    const manual = { ...stor, options: { ...stor.options, drive: { kind: 'manual' as const, power: null, side: null } } };
    expect(optionsSummary(manual)).toBe('Zincir Sağ');
    const motor = { ...stor, options: { ...stor.options, drive: { kind: 'motor' as const, power: null, side: 'left' as const } } };
    expect(optionsSummary(motor)).toBe('Motor · Sol');
    expect(optionsSummary({ ...createMechanical('zebra'), chainSide: 'left' } as MechanicalLayer)).toBe('Zincir Sol');
  });
});

describe('Revize AB: plise cam seçimi', () => {
  it('eski JSON pane null okunur; varsayılan kayıt null', () => {
    expect(parseProductOptions('plise', JSON.stringify({ kind: 'slim', frameColor: null }))).toEqual({ color: null, kind: 'slim', frameColor: null, pane: null });
    expect(defaultOptions('plise')).toEqual({ color: null, kind: null, frameColor: null, pane: null });
    expect(serializeProductOptions('plise', defaultOptions('plise'))).toBeNull();
    expect(parseProductOptions('plise', JSON.stringify({ pane: 'sol' }))).toEqual(defaultOptions('plise'));
  });

  it('pane gidiş-dönüş; Çiftli Sistem pane temizler', () => {
    const lower = mergeOptions('plise', defaultOptions('plise'), { pane: 'lower' });
    expect(parseProductOptions('plise', serializeProductOptions('plise', lower))).toEqual(lower);
    expect(mergeOptions('plise', lower, { kind: 'double' })).toEqual({ color: null, kind: 'double', frameColor: null, pane: null });
    expect(parseProductOptions('plise', JSON.stringify({ kind: 'double', pane: 'upper' })).pane).toBeNull();
  });

  it('özet: cam türden önce, Tam yazılmaz', () => {
    const base = createMechanical('plise') as PliseLayer;
    expect(optionsSummary({ ...base, options: { color: null, kind: 'slim', frameColor: 'Beyaz', pane: 'lower' } })).toBe('Alt Cam · Slim · Kasa: Beyaz');
    expect(optionsSummary({ ...base, options: { color: null, kind: null, frameColor: null, pane: 'upper' } })).toBe('Üst Cam');
    expect(optionsSummary({ ...base, options: { color: null, kind: 'slim', frameColor: null, pane: null } })).toBe('Slim');
  });
});

describe('Revize AD: jumbo kasa', () => {
  it('varsayılan stor ve zebrada null', () => {
    expect(defaultOptions('stor').jumboFrame).toBeNull();
    expect(defaultOptions('zebra').jumboFrame).toBeNull();
  });

  it('eski JSON null; geçersiz değer null; true/false korunur', () => {
    for (const type of ['stor', 'zebra'] as const) {
      expect(parseProductOptions(type, JSON.stringify({ drive: { kind: null, power: null, side: null } })).jumboFrame).toBeNull();
      expect(parseProductOptions(type, JSON.stringify({ jumboFrame: 'evet' })).jumboFrame).toBeNull();
      expect(parseProductOptions(type, JSON.stringify({ jumboFrame: 1 })).jumboFrame).toBeNull();
      expect(parseProductOptions(type, JSON.stringify({ jumboFrame: true })).jumboFrame).toBe(true);
      expect(parseProductOptions(type, JSON.stringify({ jumboFrame: false })).jumboFrame).toBe(false);
    }
  });

  it('kaydet-oku döngüsü', () => {
    for (const type of ['stor', 'zebra'] as const) {
      for (const value of [true, false]) {
        const text = serializeProductOptions(type, { ...defaultOptions(type), jumboFrame: value });
        expect(parseProductOptions(type, text).jumboFrame).toBe(value);
      }
      expect(serializeProductOptions(type, defaultOptions(type))).toBeNull();
    }
  });

  it('optionsSummary: yalnız true yazar, sürüşten sonra çıta ve lazerden önce; dikey stor etkilenmez', () => {
    const stor = { ...(createMechanical('stor') as StorLayer), options: { color: null, drive: { kind: 'motor' as const, power: 'rechargeable' as const, side: 'left' as const }, jumboFrame: true, slatCount: 2, slatColor: null, slatColorOther: null, laser: true } };
    expect(optionsSummary(stor)).toBe('Motor · Şarjlı · Sol · Jumbo Kasa · 2 Çıta · Lazer Kesim');
    expect(optionsSummary({ ...stor, options: { ...stor.options, jumboFrame: false } })).toBe('Motor · Şarjlı · Sol · 2 Çıta · Lazer Kesim');
    expect(optionsSummary({ ...stor, options: { ...stor.options, jumboFrame: null } })).toBe('Motor · Şarjlı · Sol · 2 Çıta · Lazer Kesim');
    const zebra = { ...createMechanical('zebra'), options: { drive: { kind: 'manual' as const, power: null, side: null }, jumboFrame: true } } as MechanicalLayer;
    expect(optionsSummary(zebra)).toBe('Jumbo Kasa');
    expect(optionsSummary({ ...zebra, options: { drive: { kind: 'manual' as const, power: null, side: null }, jumboFrame: false } } as MechanicalLayer)).toBeNull();
    const dikey = createMechanical('dikey_stor') as MechanicalLayer;
    expect(optionsSummary(dikey)).toBeNull();
  });

  it('seçenek ek kalem açmaz', () => {
    const stor = createMechanical('stor') as StorLayer;
    const next = mergeOptions('stor', stor.options, { jumboFrame: true });
    expect(next.jumboFrame).toBe(true);
    expect(syncDriveAddon(stor, { ...stor, options: next }).addons).toEqual(stor.addons);
  });
});

describe('Teslim Revize AH: var/yok seçenekler', () => {
  it('eski manual kaydı korunur, metne yazılmaz, zincir yönü yazılır; zincir izni aynı', () => {
    const old = parseProductOptions('stor', '{"drive":{"kind":"manual","power":null,"side":null},"jumboFrame":null,"slatCount":0,"laser":false}');
    expect(old.drive.kind).toBe('manual');
    const stor = { ...(createMechanical('stor') as StorLayer), options: old, chainSide: 'right' as const };
    expect(optionsSummary(stor)).toBe('Zincir Sağ');
    expect(driveAllowsChain(stor)).toBe(true);
    expect(driveAllowsChain({ ...stor, options: { ...old, drive: { kind: null, power: null, side: null } } })).toBe(true);
    expect(driveAllowsChain({ ...stor, options: { ...old, drive: { kind: 'motor', power: null, side: null } } })).toBe(false);
  });

  it('zıgıl ve jumbo kasa null / false / true okunur; yalnız true özette', () => {
    for (const [value, expected] of [[null, null], [false, false], [true, true]] as const) {
      const text = JSON.stringify({ drive: { kind: null, power: null, side: null }, ribbon: false, ribbonColor: null, zigil: value });
      expect(parseProductOptions('jaluzi', text).zigil).toBe(expected);
    }
    const jal = jaluzi({ zigil: true });
    expect(optionsSummary(jal)).toBe('Zıgıl');
    expect(optionsSummary(jaluzi({ zigil: false }))).toBeNull();
    expect(optionsSummary(jaluzi({ zigil: null }))).toBeNull();
  });
});
