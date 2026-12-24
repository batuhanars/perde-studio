import { applyOptionsPatch } from './layerOptions';
import { optionsFormRows, type OptionsAction, type OptionsRow } from './optionsForm';
import { createFon, createMechanical, createMechanicalPair, createRustik, createTul, createGuneslik, createWallpaper } from './product';
import type { MechanicalProductType, ProductLayer } from './types';

// Web D4a2: Seçenekler formunun satır modeli (tabletteki ProductOptionsContent'in eski per-tip bileşenleriyle aynı satırlar).
const win = (layers: ProductLayer[]) => ({ productLayers: layers });
const titles = (layer: ProductLayer, layers: ProductLayer[] = [layer]) =>
  optionsFormRows(win(layers), layer).map((row) => (row.kind === 'switch' || row.kind === 'trim' ? row.label : row.kind === 'info' ? row.text : row.title));
const chipsRow = (rows: OptionsRow[], title: string) => rows.find((row) => row.kind === 'chips' && row.title === title) as Extract<OptionsRow, { kind: 'chips' }>;
const applyAction = (layer: ProductLayer, action: OptionsAction | null): ProductLayer => {
  if (action === null) return layer;
  if (action.kind === 'patch') return applyOptionsPatch([layer], layer.id, action.patch)[0];
  return { ...layer, chainSide: action.side } as ProductLayer;
};

describe('optionsFormRows: tipe göre satırlar', () => {
  it('jaluzi: renk, çalışma şekli, yön, kurdele, zıgıl; kurdele açılınca rengi', () => {
    const jaluzi = createMechanical('jaluzi', null);
    expect(titles(jaluzi)).toEqual(['Renk', 'Çalışma Şekli', 'Zincir Yönü', 'Kurdele', 'Zıgıl']);
    const withRibbon = applyOptionsPatch([jaluzi], jaluzi.id, { ribbon: true })[0];
    expect(titles(withRibbon)).toEqual(['Renk', 'Çalışma Şekli', 'Zincir Yönü', 'Kurdele', 'Kurdele Rengi', 'Zıgıl']);
  });

  it('stor, zebra, dikey stor, tül stor, plise, tül, fon, güneşlik satırları', () => {
    expect(titles(createMechanical('stor', null))).toEqual(['Renk', 'Çalışma Şekli', 'Zincir Yönü', 'Jumbo Kasa', 'Çıta Adedi', 'Lazer Kesim']);
    expect(titles(createMechanical('zebra', null))).toEqual(['Renk', 'Çalışma Şekli', 'Zincir Yönü', 'Jumbo Kasa']);
    expect(titles(createMechanical('dikey_stor', null))).toEqual(['Renk', 'Açılma', 'Çalışma Şekli', 'Zincir Yönü', 'Lazer Kesim']);
    expect(titles(createMechanicalPair('tul_stor', null)[0])).toEqual(['Renk', 'Çalışma Şekli', 'Zincir Yönü']);
    expect(titles(createMechanical('plise', null))).toEqual(['Renk', 'Cam', 'Tür', 'Kasa Rengi']);
    expect(titles(createTul())).toEqual(['Renk', 'Toplama']);
    expect(titles(createFon('left'))).toEqual(['Renk', 'Toplama', 'Bordür', 'Saçak', 'Bulyon']);
    expect(titles(createGuneslik())).toEqual(['Renk']);
  });

  it('rustik ve duvar kağıdının seçeneği yok', () => {
    expect(optionsFormRows(win([]), createRustik())).toEqual([]);
    expect(optionsFormRows(win([]), createWallpaper())).toEqual([]);
  });

  it('çiftli plise: bölme bilgisi satırı, Cam çipi çifte uygulanabilir değil (double)', () => {
    const [upper] = createMechanicalPair('plise', null);
    expect(titles(upper)[1]).toContain('bölme');
    const double = applyAction(upper, chipsRow(optionsFormRows(win([upper]), upper), 'Tür').choices.find((c) => c.key === 'double')!.action);
    expect(titles(double, [double])).not.toContain('Cam');
  });
});

describe('optionsFormRows: dokunuş eylemleri', () => {
  it('seçili çipe yeniden dokunmak null yazar (tül toplama)', () => {
    const tul = createTul();
    const left = applyAction(tul, chipsRow(optionsFormRows(win([tul]), tul), 'Toplama').choices[0].action);
    expect((left as typeof tul).options.gather).toBe('left');
    const row = chipsRow(optionsFormRows(win([left]), left), 'Toplama');
    expect(row.choices[0].selected).toBe(true);
    expect((applyAction(left, row.choices[0].action) as typeof tul).options.gather).toBeNull();
  });

  it('çalışma şekli: manuel varsayılan seçili, motor seçilince Motor Tipi çıkar, yön drive.side a yazar', () => {
    let stor = createMechanical('stor', null) as ProductLayer & { options: { drive: { kind: string | null; side: string | null; power: string | null } } };
    const kindRow = () => chipsRow(optionsFormRows(win([stor]), stor), 'Çalışma Şekli');
    expect(kindRow().choices.find((c) => c.selected)?.key).toBe('manual');
    expect(kindRow().choices.find((c) => c.key === 'manual')!.action).toBeNull(); // zaten seçili manuel: değişiklik yok
    stor = applyAction(stor, kindRow().choices.find((c) => c.key === 'motor')!.action) as typeof stor;
    expect(stor.options.drive.kind).toBe('motor');
    expect(titles(stor)).toContain('Motor Tipi');
    expect(titles(stor)).toContain('Motor Yönü');
    stor = applyAction(stor, chipsRow(optionsFormRows(win([stor]), stor), 'Motor Yönü').choices[1].action) as typeof stor;
    expect(stor.options.drive.side).toBe('right');
  });

  it('manuelde yön zincir yönüne yazılır', () => {
    const stor = createMechanical('jaluzi', null);
    const action = chipsRow(optionsFormRows(win([stor]), stor), 'Zincir Yönü').choices[0].action;
    expect(action).toEqual({ kind: 'chainSide', side: 'left' });
  });

  it('plise cam çipi: Tam seçili, Üst yazar, tekrar dokunmak Tam a döner', () => {
    let plise = createMechanical('plise', null) as ProductLayer & { options: { pane: string | null } };
    const pane = () => chipsRow(optionsFormRows(win([plise]), plise), 'Cam');
    expect(pane().choices.find((c) => c.selected)?.key).toBe('full');
    plise = applyAction(plise, pane().choices.find((c) => c.key === 'upper')!.action) as typeof plise;
    expect(plise.options.pane).toBe('upper');
    plise = applyAction(plise, pane().choices.find((c) => c.key === 'upper')!.action) as typeof plise;
    expect(plise.options.pane).toBeNull();
  });

  it('plise türü: alt bölmeyi silecek ve içinde veri varsa onay ister, boşsa sormaz', () => {
    const [upper, lower] = createMechanicalPair('plise', null);
    const double = applyOptionsPatch([upper, lower], upper.id, { kind: 'double' }) as ProductLayer[];
    const layers = double;
    const row = chipsRow(optionsFormRows(win(layers), layers[0]), 'Tür');
    const screwed = row.choices.find((c) => c.key === 'screwed')!;
    expect(screwed.confirm).toBeNull(); // alt bölme boş
    const filled = layers.map((l, i) => (i === 1 ? ({ ...l, width: 100 } as ProductLayer) : l));
    const row2 = chipsRow(optionsFormRows(win(filled), filled[0]), 'Tür');
    expect(row2.choices.find((c) => c.key === 'screwed')!.confirm).toEqual({
      title: 'Alt bölme silinsin mi?',
      message: 'Alt bölmedeki ölçü, fiyat ve notlar silinir.',
      confirmLabel: 'Sil',
    });
  });

  it('stor çıta adedi: sıfırda azalt yok, artır bir fazla yazar', () => {
    const stor = createMechanical('stor' as MechanicalProductType, null);
    const row = optionsFormRows(win([stor]), stor).find((r) => r.kind === 'stepper') as Extract<OptionsRow, { kind: 'stepper' }>;
    expect(row.decrease).toBeNull();
    expect(applyAction(stor, row.increase)).toMatchObject({ options: { slatCount: 1 } });
  });

  it('stor çıta rengi (AY3): adet 0 iken satır yok; adet > 0 iken çipler; Diğer renk seçici satırı getirir; başka renk onu temizler', () => {
    const stor = createMechanical('stor' as MechanicalProductType, null);
    expect(titles(stor)).not.toContain('Çıta Rengi');
    const two = applyOptionsPatch([stor], stor.id, { slatCount: 2 })[0];
    expect(titles(two)).toEqual(['Renk', 'Çalışma Şekli', 'Zincir Yönü', 'Jumbo Kasa', 'Çıta Adedi', 'Çıta Rengi', 'Lazer Kesim']);
    const colorRow = chipsRow(optionsFormRows(win([two]), two), 'Çıta Rengi');
    expect(colorRow.choices.map((c) => c.label)).toEqual(['Beyaz', 'Krem', 'Siyah', 'Gold', 'Gri', 'Antrasit', 'Diğer']);
    const other = applyAction(two, colorRow.choices[6].action);
    expect(titles(other)).toContain('Çıta Rengi (Diğer)');
    const pickRow = optionsFormRows(win([other]), other).find((r) => r.kind === 'color' && r.title === 'Çıta Rengi (Diğer)') as Extract<OptionsRow, { kind: 'color' }>;
    expect(pickRow.value).toBeNull();
    const typed = applyAction(other, pickRow.set('#7B4A2D'));
    expect(typed).toMatchObject({ options: { slatColor: 'other', slatColorOther: '#7B4A2D' } });
    expect(optionsFormRows(win([typed]), typed)).toContainEqual(expect.objectContaining({ kind: 'color', title: 'Çıta Rengi (Diğer)', value: '#7B4A2D' }));
    // Eski kayıttaki yazılı ad: seçicide renk yok, ad bilgi satırında görünür.
    const written = applyOptionsPatch([other], other.id, { slatColorOther: 'Ceviz' })[0];
    const writtenRows = optionsFormRows(win([written]), written);
    expect(writtenRows).toContainEqual(expect.objectContaining({ kind: 'color', title: 'Çıta Rengi (Diğer)', value: null }));
    expect(writtenRows).toContainEqual({ kind: 'info', text: 'Yazılı renk: Ceviz' });
    expect(chipsRow(optionsFormRows(win([typed]), typed), 'Çıta Rengi').choices.map((c) => c.swatch)).toEqual(['#FFFFFF', '#F3E5C3', '#1A1A1A', '#D4AF37', '#9AA0A3', '#3B4146', '#7B4A2D']);
    const gray = applyAction(typed, chipsRow(optionsFormRows(win([typed]), typed), 'Çıta Rengi').choices[4].action);
    expect(gray).toMatchObject({ options: { slatColor: 'gray', slatColorOther: null } });
    expect(titles(gray)).not.toContain('Çıta Rengi (Diğer)');
    // Adet 0'a inince değerler silinmez, yalnız satır gizlenir.
    const zero = applyOptionsPatch([gray], gray.id, { slatCount: 0 })[0];
    expect(titles(zero)).not.toContain('Çıta Rengi');
    expect(zero).toMatchObject({ options: { slatColor: 'gray' } });
  });

  it('fon süsü: yön seçilince yazılır, kapatma null yazar; kasa rengi metni normalize edilir', () => {
    const fon = createFon('left');
    const trim = optionsFormRows(win([fon]), fon).find((r) => r.kind === 'trim' && r.label === 'Bordür') as Extract<OptionsRow, { kind: 'trim' }>;
    expect(trim.sides.map((s) => s.label)).toEqual(['Sol', 'Sağ']);
    const on = applyAction(fon, trim.set('right')) as typeof fon;
    expect(on.options.border).toBe('right');
    const off = applyAction(on, trim.set(null)) as typeof fon;
    expect(off.options.border).toBeNull();

    const plise = createMechanical('plise', null);
    const text = optionsFormRows(win([plise]), plise).find((r) => r.kind === 'text') as Extract<OptionsRow, { kind: 'text' }>;
    expect(text.set('')).toBeNull(); // değişiklik yok
    expect(applyAction(plise, text.set('  Antrasit '))).toMatchObject({ options: { frameColor: 'Antrasit' } });
  });
});
