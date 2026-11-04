import { defaultShopSettings } from '../domain/catalog';
import { layerTotal } from '../domain/pricing';
import { optionsSummary } from '../domain/productOptions';
import type { LayerAddon, ProductLayer } from '../domain/types';
import { useCatalogStore } from './catalogStore';
import { useMeasurementStore } from './measurementStore';

// Teslim Revize V3: süs seçenekleri (Bordür, Saçak, Bulyon, Kurdele) ek kalem açar / kapatır.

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
  useCatalogStore.setState({ fabrics: [], pleatTypes: [], productVariants: [], contractClauses: [], settings: defaultShopSettings() });
  ms().createOrder('test-customer');
  ms().addRoom();
  ms().addWindow(BOX);
}

function win() {
  const room = ms().rooms.find((r) => r.id === ms().selectedRoomId)!;
  return room.windows[room.windows.length - 1];
}

function layerAt(index: number): ProductLayer {
  return win().productLayers[index];
}

const addonsOf = (index: number): LayerAddon[] => layerAt(index).addons;
const optionAddons = (index: number) => addonsOf(index).filter((addon) => addon.source === 'option');

function fonLayer(): { windowId: string; layerId: string } {
  const windowId = win().id;
  ms().addFon(windowId, 'left');
  return { windowId, layerId: layerAt(0).id };
}

function jaluziLayer(): { windowId: string; layerId: string } {
  const windowId = win().id;
  ms().addMechanical(windowId, 'jaluzi');
  return { windowId, layerId: layerAt(0).id };
}

beforeEach(() => {
  resetStores();
});

describe('fon: Bordür, Saçak, Bulyon', () => {
  it('seçenek açılınca kalem kendiliğinden açılır: ad, adet, miktar 1, fiyat boş, source option', () => {
    const { windowId, layerId } = fonLayer();
    expect(addonsOf(0)).toEqual([]);
    ms().setLayerOptions(windowId, layerId, { border: 'left' });
    expect(optionAddons(0)).toEqual([{ id: expect.any(String), name: 'Bordür', unit: 'adet', quantity: 1, unitPrice: null, source: 'option' }]);

    ms().setLayerOptions(windowId, layerId, { fringe: 'right' });
    ms().setLayerOptions(windowId, layerId, { pompom: 'left' });
    expect(optionAddons(0).map((addon) => addon.name)).toEqual(['Bordür', 'Saçak', 'Bulyon']);
  });

  it('seçenek kapanınca yalnız o option kalem silinir; diğerleri kalır', () => {
    const { windowId, layerId } = fonLayer();
    ms().setLayerOptions(windowId, layerId, { border: 'left', fringe: 'left' });
    ms().setLayerOptions(windowId, layerId, { border: null });
    expect(optionAddons(0).map((addon) => addon.name)).toEqual(['Saçak']);
    ms().setLayerOptions(windowId, layerId, { fringe: null });
    expect(addonsOf(0)).toEqual([]);
  });

  it('sol/sağ değişimi kalemi etkilemez, ikinci kez eklemez; ustanın girdiği fiyat ve miktar korunur', () => {
    const { windowId, layerId } = fonLayer();
    ms().setLayerOptions(windowId, layerId, { border: 'left' });
    const created = optionAddons(0)[0];
    ms().updateLayerAddon(windowId, layerId, created.id, { name: 'Bordür', unit: 'mt', quantity: 3.2, unitPrice: 45 });

    ms().setLayerOptions(windowId, layerId, { border: 'right' });
    expect(optionAddons(0)).toHaveLength(1);
    expect(optionAddons(0)[0]).toMatchObject({ id: created.id, unit: 'mt', quantity: 3.2, unitPrice: 45 });
  });

  it('usta kalemi sildiyse ilgisiz seçenek değişikliğinde (yön, başka seçenek) geri gelmez', () => {
    const { windowId, layerId } = fonLayer();
    ms().setLayerOptions(windowId, layerId, { border: 'left' });
    ms().removeLayerAddon(windowId, layerId, optionAddons(0)[0].id);
    expect(addonsOf(0)).toEqual([]);

    ms().setLayerOptions(windowId, layerId, { border: 'right' }); // yön değişimi
    ms().setLayerOptions(windowId, layerId, { gather: true }); // ilgisiz seçenek
    expect(addonsOf(0)).toEqual([]);

    // Kapatıp yeniden açmak yeni bir açılış: kalem yeniden doğar.
    ms().setLayerOptions(windowId, layerId, { border: null });
    ms().setLayerOptions(windowId, layerId, { border: 'left' });
    expect(optionAddons(0).map((addon) => addon.name)).toEqual(['Bordür']);
  });

  it('elle eklenen kaleme (aynı adlı olsa da) dokunulmaz: kapanışta silinmez, option kalemi ayrı açılır', () => {
    const { windowId, layerId } = fonLayer();
    ms().addLayerAddon(windowId, layerId, { name: 'Bordür', unit: 'mt', quantity: 2, unitPrice: 30 });
    ms().addLayerAddon(windowId, layerId, { name: 'Ek parça', unit: 'adet', quantity: 1, unitPrice: 10 });

    ms().setLayerOptions(windowId, layerId, { border: 'left' });
    // Elle eklenen "Bordür" kalır, ayrıca option kalemi de açılır.
    expect(addonsOf(0).map((addon) => [addon.name, addon.source])).toEqual([
      ['Bordür', 'manual'],
      ['Ek parça', 'manual'],
      ['Bordür', 'option'],
    ]);

    ms().setLayerOptions(windowId, layerId, { border: null });
    expect(addonsOf(0).map((addon) => [addon.name, addon.source])).toEqual([
      ['Bordür', 'manual'],
      ['Ek parça', 'manual'],
    ]);
  });

  it('motor (drive) kalemine dokunulmaz; fon dışı tipte süs kalemi yok', () => {
    const { windowId, layerId } = jaluziLayer();
    ms().setLayerOptions(windowId, layerId, { drive: { kind: 'motor', power: 'rechargeable' } });
    expect(addonsOf(0).map((addon) => addon.source)).toEqual(['drive']);
    ms().setLayerOptions(windowId, layerId, { ribbon: true });
    expect(addonsOf(0).map((addon) => [addon.name, addon.source])).toEqual([
      ['Motor · Şarjlı', 'drive'],
      ['Kurdele', 'option'],
    ]);
    ms().setLayerOptions(windowId, layerId, { ribbon: false });
    expect(addonsOf(0).map((addon) => addon.source)).toEqual(['drive']);
  });

  it('fiyat toplama girer; fiyatı boş kalem toplamı bozmaz', () => {
    const { windowId, layerId } = fonLayer();
    ms().setLayerUnitPrice(windowId, layerId, 100);
    ms().setLayerQuantity(windowId, layerId, 2);
    ms().setLayerOptions(windowId, layerId, { border: 'left', fringe: 'left' });
    expect(layerTotal(layerAt(0))).toBe(200); // fiyatsız süs kalemleri 0 sayılmaz, eksik sayılır
    const [border, fringe] = optionAddons(0);
    ms().updateLayerAddon(windowId, layerId, border.id, { name: 'Bordür', unit: 'mt', quantity: 3, unitPrice: 40 });
    ms().updateLayerAddon(windowId, layerId, fringe.id, { name: 'Saçak', unit: 'adet', quantity: 1, unitPrice: 15 });
    expect(layerTotal(layerAt(0))).toBe(200 + 120 + 15);
  });
});

describe('jaluzi: Kurdele', () => {
  it('açılınca Kurdele kalemi, kapanınca silinir; renk seçimi kalemi etkilemez', () => {
    const { windowId, layerId } = jaluziLayer();
    ms().setLayerOptions(windowId, layerId, { ribbon: true });
    expect(optionAddons(0)).toEqual([{ id: expect.any(String), name: 'Kurdele', unit: 'adet', quantity: 1, unitPrice: null, source: 'option' }]);
    const id = optionAddons(0)[0].id;
    ms().setLayerOptions(windowId, layerId, { ribbonColor: '#A33B3B' });
    expect(optionAddons(0).map((addon) => addon.id)).toEqual([id]);
    ms().setLayerOptions(windowId, layerId, { ribbon: false });
    expect(addonsOf(0)).toEqual([]);
  });

  it('Zıgıl değişmez: kalem açmaz, özet metninde yazılı kalır', () => {
    const { windowId, layerId } = jaluziLayer();
    ms().setLayerOptions(windowId, layerId, { zigil: true });
    expect(addonsOf(0)).toEqual([]);
    expect(optionsSummary(layerAt(0))).toBe('Zıgıl');
  });
});

describe('eski siparişler (V3/3)', () => {
  it('seçeneği zaten açık eski katmana geriye dönük kalem açılmaz; ilgisiz değişiklik de açmaz', () => {
    const { windowId, layerId } = fonLayer();
    // Eski kayıt: seçenek açık, kalem yok (revizeden önce açılmış).
    useMeasurementStore.setState((state) => ({
      orders: state.orders.map((order) => ({
        ...order,
        rooms: order.rooms.map((room) => ({
          ...room,
          windows: room.windows.map((w) => ({
            ...w,
            productLayers: w.productLayers.map((layer) =>
              layer.id === layerId && layer.type === 'fon' ? { ...layer, options: { ...layer.options, border: 'left' as const } } : layer
            ),
          })),
        })),
      })),
    }));
    expect(addonsOf(0)).toEqual([]);
    ms().setLayerOptions(windowId, layerId, { gather: true });
    ms().setLayerOptions(windowId, layerId, { border: 'right' });
    expect(addonsOf(0)).toEqual([]);
    // Kapatınca silinecek option kalemi yok; elle kalemlere dokunulmaz.
    ms().setLayerOptions(windowId, layerId, { border: null });
    expect(addonsOf(0)).toEqual([]);
  });
});
