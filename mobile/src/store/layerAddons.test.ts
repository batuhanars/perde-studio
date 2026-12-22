import { defaultShopSettings } from '@shared/domain/catalog';
import { contractProductTypeLabels } from '@shared/domain/contract';
import { buildOrderDocument } from '@shared/domain/document';
import { documentBodyHtml } from '@shared/documents/renderDocumentHtml';
import { layerTotal } from '@shared/domain/pricing';
import { orderMoney, orderSummaryNotIncluded, orderSummaryRows } from '@shared/domain/orderSummary';
import type { LayerAddon, MechanicalLayer, StorLayer } from '@shared/domain/types';
import { useCatalogStore } from './catalogStore';
import { useMeasurementStore } from './measurementStore';

/** Teslim Revize L6: ek kalemler ve motor satırı. */
const BOX = 412;
const ms = () => useMeasurementStore.getState();

function resetStores() {
  useMeasurementStore.setState({
    orders: [],
    orderNumberFloor: 0,
    selectedOrderId: null,
    rooms: [],
    selectedRoomId: null,
    selectedWindowId: null,
    historyByRoom: {},
    editingRoomId: null,
    editingRoomDraft: '',
    editingRoomSelectAll: false,
  });
  useCatalogStore.setState({ brands: [], fabrics: [], pleatTypes: [], settings: defaultShopSettings() });
  ms().createOrder('test-customer');
  ms().addRoom();
}

function win() {
  const room = ms().rooms.find((r) => r.id === ms().selectedRoomId)!;
  return room.windows[room.windows.length - 1];
}
const layers = () => win().productLayers;
const addons = (index = 0): LayerAddon[] => layers()[index].addons;
const order = () => ms().orders.find((o) => o.id === ms().selectedOrderId)!;

function storWindow() {
  ms().addWindow(BOX);
  const wid = win().id;
  ms().addMechanical(wid, 'stor');
  return { wid, id: layers()[0].id };
}

beforeEach(resetStores);

describe('ek kalem eylemleri', () => {
  it('ekler, günceller, kaldırır; kaynak manual; geri alınır', () => {
    const { wid, id } = storWindow();
    ms().addLayerAddon(wid, id, { name: '  Ek parça ', unit: 'adet', quantity: 2, unitPrice: 150 });
    expect(addons()).toMatchObject([{ name: 'Ek parça', unit: 'adet', quantity: 2, unitPrice: 150, source: 'manual' }]);
    const addonId = addons()[0].id;

    ms().updateLayerAddon(wid, id, addonId, { name: 'Ek parça', unit: 'mt', quantity: 3, unitPrice: null });
    expect(addons()[0]).toMatchObject({ unit: 'mt', quantity: 3, unitPrice: null, source: 'manual' });

    ms().removeLayerAddon(wid, id, addonId);
    expect(addons()).toEqual([]);
    ms().undo();
    expect(addons()).toHaveLength(1);
  });

  it('boş ad, negatif/sonsuz sayı, bilinmeyen kalem, değişmeyen değer: no-op', () => {
    const { wid, id } = storWindow();
    ms().addLayerAddon(wid, id, { name: 'A', unit: 'adet', quantity: 1, unitPrice: 10 });
    const before = ms().orders;
    ms().addLayerAddon(wid, id, { name: '  ', unit: 'adet', quantity: 1, unitPrice: 10 });
    ms().addLayerAddon(wid, id, { name: 'B', unit: 'adet', quantity: -1, unitPrice: 10 });
    ms().addLayerAddon(wid, id, { name: 'B', unit: 'adet', quantity: 1, unitPrice: Infinity });
    ms().updateLayerAddon(wid, id, 'yok', { name: 'C', unit: 'adet', quantity: 1, unitPrice: 1 });
    ms().updateLayerAddon(wid, id, addons()[0].id, { name: 'A', unit: 'adet', quantity: 1, unitPrice: 10 });
    ms().removeLayerAddon(wid, id, 'yok');
    expect(ms().orders).toBe(before);
  });

  it('kilitli sipariş: yazmaz', () => {
    const { wid, id } = storWindow();
    ms().addLayerAddon(wid, id, { name: 'A', unit: 'adet', quantity: 1, unitPrice: 10 });
    ms().lockOrder(ms().selectedOrderId!, '2026-11-03T10:00:00.000Z');
    ms().addLayerAddon(wid, id, { name: 'B', unit: 'adet', quantity: 1, unitPrice: 10 });
    ms().removeLayerAddon(wid, id, addons()[0].id);
    expect(addons()).toHaveLength(1);
  });

  it('katman silinince (çift dahil) ek kalemleri de gider; geri al döndürür', () => {
    ms().addWindow(BOX);
    const wid = win().id;
    ms().addMechanical(wid, 'tul_stor');
    ms().addLayerAddon(wid, layers()[1].id, { name: 'A', unit: 'adet', quantity: 1, unitPrice: 10 });
    ms().removeProductLayer(wid, layers()[0].id);
    expect(layers()).toEqual([]);
    ms().undo();
    expect(layers()[1].addons).toHaveLength(1);
  });
});

describe('motor satırı (L6/3)', () => {
  it('motor seçilince tek drive kalemi: "Motor · Şarjlı", adet, miktar 1, fiyat boş; güç değişince ad güncellenir fiyat kalır', () => {
    const { wid, id } = storWindow();
    ms().setLayerOptions(wid, id, { drive: { kind: 'motor' } });
    expect(addons()).toMatchObject([{ name: 'Motor', unit: 'adet', quantity: 1, unitPrice: null, source: 'drive' }]);
    ms().setLayerOptions(wid, id, { drive: { power: 'rechargeable' } });
    expect(addons()).toHaveLength(1);
    expect(addons()[0].name).toBe('Motor · Şarjlı');

    ms().updateLayerAddon(wid, id, addons()[0].id, { name: 'Motor · Şarjlı', unit: 'adet', quantity: 1, unitPrice: 2500 });
    ms().setLayerOptions(wid, id, { drive: { power: 'electric' } });
    expect(addons()[0]).toMatchObject({ name: 'Motor · Elektrikli', unitPrice: 2500, source: 'drive' });
    ms().setLayerOptions(wid, id, { drive: { side: 'left' } });
    expect(addons()).toHaveLength(1);
  });

  it('otomasyon da satır kurur; manuel, redüktör, seçimsiz silinir; elle kalemlere dokunulmaz', () => {
    const { wid, id } = storWindow();
    ms().addLayerAddon(wid, id, { name: 'Elle', unit: 'adet', quantity: 1, unitPrice: 5 });
    ms().setLayerOptions(wid, id, { drive: { kind: 'motor', power: 'electric', side: 'left' } });
    expect(addons().map((a) => a.source)).toEqual(['drive', 'manual']);
    ms().setLayerOptions(wid, id, { drive: { kind: 'manual' } });
    expect(addons().map((a) => a.source)).toEqual(['manual']);
    ms().setLayerOptions(wid, id, { drive: { kind: 'motor', power: 'electric' } });
    ms().setLayerOptions(wid, id, { drive: { kind: null } });
    expect(addons().map((a) => a.source)).toEqual(['manual']);
  });

  it('jaluzi: ahşap motor -> malzeme değişince çalışma şekli temizlenir, motor satırı da gider', () => {
    ms().addWindow(BOX);
    const wid = win().id;
    ms().addMechanical(wid, 'jaluzi');
    const id = layers()[0].id;
    ms().setLayerOptions(wid, id, { material: 'wood', drive: { kind: 'motor', power: 'automation', side: 'right' } });
    expect(addons()[0].name).toBe('Motor · Otomasyon');
    ms().setLayerOptions(wid, id, { material: 'metal' });
    expect(addons()).toEqual([]);
  });

  it('sildiği motor satırı ilgisiz seçenek yüzünden geri gelmez; redüktörde satır yok', () => {
    const { wid, id } = storWindow();
    ms().setLayerOptions(wid, id, { drive: { kind: 'motor', power: 'electric' } });
    ms().removeLayerAddon(wid, id, addons()[0].id);
    ms().setLayerOptions(wid, id, { laser: true });
    expect(addons()).toEqual([]);
  });
});

describe('para zinciri (L6/5)', () => {
  it('layerTotal: katman + ek kalemler, null satır girmez', () => {
    const { wid, id } = storWindow();
    ms().setLayerQuantity(wid, id, 2);
    ms().setLayerUnitPrice(wid, id, 100);
    ms().addLayerAddon(wid, id, { name: 'A', unit: 'adet', quantity: 2, unitPrice: 50 });
    ms().addLayerAddon(wid, id, { name: 'B', unit: 'adet', quantity: null, unitPrice: 999 });
    expect(layerTotal(layers()[0])).toBe(300);
  });

  it('orderMoney: liste toplamı ek kalemleri içerir; fiyatı boş motor satırı "fiyatı eksik" sayılır', () => {
    const { wid, id } = storWindow();
    ms().setLayerQuantity(wid, id, 2);
    ms().setLayerUnitPrice(wid, id, 100);
    expect(orderMoney(order())).toMatchObject({ listTotal: 200, missingPriceCount: 0 });
    ms().setLayerOptions(wid, id, { drive: { kind: 'motor', power: 'rechargeable' } });
    expect(orderMoney(order())).toMatchObject({ listTotal: 200, missingPriceCount: 1 });
    ms().updateLayerAddon(wid, id, addons()[0].id, { name: 'Motor · Şarjlı', unit: 'adet', quantity: 1, unitPrice: 2500 });
    expect(orderMoney(order())).toMatchObject({ listTotal: 2700, missingPriceCount: 0 });
  });

  it('dahil olmayan katmanın ek kalemi toplama girmez, "Siparişe dahil değil" kartında görünür', () => {
    const { wid, id } = storWindow();
    ms().setLayerQuantity(wid, id, 1);
    ms().setLayerUnitPrice(wid, id, 100);
    ms().addLayerAddon(wid, id, { name: 'A', unit: 'adet', quantity: 1, unitPrice: 50 });
    ms().setLayerIncluded(wid, id, false);
    expect(orderMoney(order())).toMatchObject({ listTotal: 0, missingPriceCount: 0 });
    expect(orderSummaryRows(order(), [], [])).toEqual([]);
    const rows = orderSummaryNotIncluded(order(), [], []);
    expect(rows.map((r) => r.label)).toEqual(['Oda 1 · Stor 1', 'Oda 1 · Stor 1']);
    expect(rows[1]).toMatchObject({ addonId: expect.any(String), fabricName: 'A', total: 50, options: null });
  });
});

describe('özet ve belge (L7)', () => {
  function build() {
    const { wid, id } = storWindow();
    ms().setLayerQuantity(wid, id, 2);
    ms().setLayerUnitPrice(wid, id, 100);
    ms().setLayerOptions(wid, id, { laser: true, slatCount: 4, drive: { kind: 'motor', power: 'rechargeable', side: 'right' } });
    ms().updateLayerAddon(wid, id, addons()[0].id, { name: 'Motor · Şarjlı', unit: 'adet', quantity: 1, unitPrice: 2500 });
    return order();
  }

  it('özet: ek kalem katman satırının altında; seçenek özeti ayrı alan, etikete eklenmez', () => {
    const rows = orderSummaryRows(build(), [], [])[0].rows;
    expect(rows.map((r) => r.label)).toEqual(['Stor 1', 'Stor 1']);
    expect(rows[0].options).toBe('Motor · Şarjlı · Sağ · 4 Çıta · Lazer Kesim');
    expect(rows[1]).toMatchObject({ fabricName: 'Motor · Şarjlı', options: null, total: 2500, unit: 'adet' });
    expect(orderSummaryRows(order(), [], [])[0].subtotal).toBe(2700);
  });

  it('belge: iki belgede options basılır, ek kalem ayrı satır (ölçü —), föyde fiyatsız', () => {
    const o = build();
    const input = { order: o, customer: null, shop: defaultShopSettings(), fabrics: [], pleatTypes: [] };
    const quote = buildOrderDocument(input, 'quote');
    const lines = quote.rooms[0].windows[0].lines;
    expect(lines).toHaveLength(2);
    expect(lines[0].options).toBe('Motor · Şarjlı · Sağ · 4 Çıta · Lazer Kesim');
    expect(lines[1]).toMatchObject({ label: 'Stor 1', fabric: 'Motor · Şarjlı', options: null, quantity: '1 adet', total: '2.500 TL' });
    expect(lines[1].width).toEqual({ text: '—', missing: false });
    expect(quote.rooms[0].subtotal).toBe('2.700 TL');

    const production = buildOrderDocument(input, 'production');
    const foy = production.rooms[0].windows[0].lines;
    expect(foy).toHaveLength(2);
    expect(foy[0].options).toBe(lines[0].options);
    expect(JSON.stringify(foy)).not.toContain('unitPrice');
    expect(JSON.stringify(foy)).not.toContain('2.500');
  });
});

describe('belge HTML, sözleşme ve arama yeni tiplerle (L7/3)', () => {
  it('HTML: seçenek özeti iki belgede kumaş adının altında; ek kalem satırı basılır, föyde fiyat yok', () => {
    const { wid, id } = storWindow();
    ms().setLayerOptions(wid, id, { laser: true });
    ms().addLayerAddon(wid, id, { name: 'Ek parça', unit: 'adet', quantity: 1, unitPrice: 77 });
    const input = { order: order(), customer: null, shop: defaultShopSettings(), fabrics: [], pleatTypes: [] };
    const quote = documentBodyHtml(buildOrderDocument(input, 'quote'));
    const foy = documentBodyHtml(buildOrderDocument(input, 'production'));
    for (const html of [quote, foy]) {
      expect(html).toContain('<span class="opt">Lazer Kesim</span>');
      expect(html).toContain('Ek parça');
    }
    expect(quote).toContain('77');
    expect(foy).not.toContain('77 TL');
  });

  it('sözleşme tür listesi ve arama etiketi yeni tipleri taşır', () => {
    ms().addWindow(BOX);
    const wid = win().id;
    ms().addMechanical(wid, 'tul_stor');
    ms().addMechanical(wid, 'zebra');
    ms().addMechanical(wid, 'dikey_stor');
    ms().addWallpaper(wid);
    expect(contractProductTypeLabels(order())).toEqual(['Dikey Stor', 'Zebra', 'Tül Stor', 'Duvar Kağıdı']);
  });
});

// tür bekçisi: yeni alanlar katman tiplerinde
it('katman tipleri addons taşır', () => {
  ms().addWindow(BOX);
  const wid = win().id;
  ms().addMechanical(wid, 'stor');
  const stor = layers()[0] as StorLayer & MechanicalLayer;
  expect(stor.addons).toEqual([]);
});
