import { defaultShopSettings } from '@shared/domain/catalog';
import { layerHasEnteredData, pliseLowerRemovedBy } from '@shared/domain/layerOptions';
import { isPaired, productLayerLabels } from '@shared/domain/product';
import { effectiveChainSide } from '@shared/domain/product';
import type { JaluziLayer, MechanicalLayer, PliseLayer, StorLayer } from '@shared/domain/types';
import { useCatalogStore } from './catalogStore';
import { useMeasurementStore } from './measurementStore';

/** Teslim Revize L4: `setLayerOptions` ve çiftli plise (L3/2, L3/8). */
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
const historyLength = () => ms().historyByRoom[ms().selectedRoomId!]?.past.length ?? 0;

function newWindow() {
  ms().addWindow(BOX);
  return win().id;
}

beforeEach(resetStores);

describe('setLayerOptions', () => {
  it('seçeneği yazar, geri alınır; aynı yama no-op (geçmişe girmez)', () => {
    const wid = newWindow();
    ms().addMechanical(wid, 'jaluzi');
    const id = layers()[0].id;
    const steps = historyLength();

    ms().setLayerOptions(wid, id, { material: 'wood', variant: '25 mm' });
    expect((layers()[0] as JaluziLayer).options).toMatchObject({ material: 'wood', variant: '25 mm' });
    expect(historyLength()).toBe(steps + 1);

    ms().setLayerOptions(wid, id, { material: 'wood', variant: '25 mm' });
    expect(historyLength()).toBe(steps + 1);

    ms().undo();
    expect((layers()[0] as JaluziLayer).options.material).toBeNull();
  });

  it('malzeme değişince tür ve çalışma şekli temizlenir', () => {
    const wid = newWindow();
    ms().addMechanical(wid, 'jaluzi');
    const id = layers()[0].id;
    ms().setLayerOptions(wid, id, { material: 'wood', variant: '65 mm', drive: { kind: 'motor', power: 'electric', side: 'left' } });
    ms().setLayerOptions(wid, id, { material: 'metal' });
    expect((layers()[0] as JaluziLayer).options).toMatchObject({ material: 'metal', variant: null, drive: { kind: null, power: null, side: null } });
  });

  it('zincir yönü chainSide a, motor yönü drive.side a yazılır; ikisi birbirini ezmez (Revize T2)', () => {
    const wid = newWindow();
    ms().addMechanical(wid, 'stor');
    const id = layers()[0].id;
    ms().setLayerChainSide(wid, id, 'right');
    expect((layers()[0] as StorLayer).chainSide).toBe('right');
    expect((layers()[0] as StorLayer).options.drive.side).toBeNull();
    ms().setLayerOptions(wid, id, { drive: { kind: 'motor' } });
    ms().setLayerOptions(wid, id, { drive: { side: 'left' } });
    expect((layers()[0] as StorLayer).options.drive).toMatchObject({ kind: 'motor', side: 'left' });
    expect((layers()[0] as StorLayer).chainSide).toBe('right');
  });

  it('seçeneği olmayan katman, bilinmeyen id: no-op', () => {
    const wid = newWindow();
    ms().addGuneslik(wid);
    ms().addMechanical(wid, 'tul_stor');
    const before = ms().orders;
    ms().setLayerOptions(wid, layers()[0].id, { gather: 'left' });
    ms().setLayerOptions(wid, layers()[1].id, { laser: true });
    ms().setLayerOptions(wid, 'yok', { laser: true });
    expect(ms().orders).toBe(before);
  });

  it('kilitli sipariş: yazmaz', () => {
    const wid = newWindow();
    ms().addMechanical(wid, 'stor');
    ms().lockOrder(ms().selectedOrderId!, '2026-11-03T10:00:00.000Z');
    ms().setLayerOptions(wid, layers()[0].id, { laser: true });
    expect((layers()[0] as StorLayer).options.laser).toBe(false);
  });

  it('motor seçilince zincir okunmaz ama saklı yön durur', () => {
    const wid = newWindow();
    ms().addMechanical(wid, 'stor');
    const id = layers()[0].id;
    ms().setLayerChainSide(wid, id, 'right');
    expect(effectiveChainSide(layers()[0])).toBe('right');
    ms().setLayerOptions(wid, id, { drive: { kind: 'motor', power: 'rechargeable', side: 'left' } });
    expect(effectiveChainSide(layers()[0])).toBeNull();
    expect((layers()[0] as MechanicalLayer).chainSide).toBe('right');
    ms().setLayerOptions(wid, id, { drive: { kind: 'manual' } });
    expect(effectiveChainSide(layers()[0])).toBe('right');
  });
});

describe('çiftli plise', () => {
  function pliseWithDouble() {
    const wid = newWindow();
    ms().addMechanical(wid, 'plise');
    const id = layers()[0].id;
    ms().setLayerOptions(wid, id, { kind: 'double' });
    return { wid, id };
  }

  it('"Çiftli Sistem" seçilince ikinci katman doğar: üst mevcut, alt yeni, bitişik, aynı cam; tek geri alma adımı', () => {
    const wid = newWindow();
    ms().addMechanical(wid, 'plise');
    const original = layers()[0] as PliseLayer;
    const steps = historyLength();
    ms().setLayerOptions(wid, original.id, { kind: 'double', frameColor: 'Antrasit' });

    expect(layers()).toHaveLength(2);
    const [upper, lower] = layers() as PliseLayer[];
    expect(upper.id).toBe(original.id);
    expect(upper).toMatchObject({ pairPart: 'upper', segmentId: original.segmentId });
    expect(lower).toMatchObject({ pairPart: 'lower', segmentId: original.segmentId, width: null, height: null, included: true, addons: [] });
    expect(upper.pairId).not.toBeNull();
    expect(lower.pairId).toBe(upper.pairId);
    expect(upper.options).toEqual({ color: null, kind: 'double', frameColor: 'Antrasit', pane: null });
    expect(lower.options).toEqual({ color: null, kind: 'double', frameColor: 'Antrasit', pane: null });
    expect(productLayerLabels(layers())).toEqual(['Plise 1 · Üst', 'Plise 1 · Alt']);
    expect(historyLength()).toBe(steps + 1);

    ms().undo();
    expect(layers()).toHaveLength(1);
    expect(isPaired(layers()[0])).toBe(false);
  });

  it('kasa rengi çiftte ortak: birine yazılan ikisine yazılır (alt bölmeden de)', () => {
    const { wid } = pliseWithDouble();
    ms().setLayerOptions(wid, layers()[1].id, { frameColor: 'Bej' });
    expect((layers() as PliseLayer[]).map((layer) => layer.options.frameColor)).toEqual(['Bej', 'Bej']);
    ms().setLayerOptions(wid, layers()[0].id, { frameColor: 'Kahve' });
    expect((layers() as PliseLayer[]).map((layer) => layer.options.frameColor)).toEqual(['Kahve', 'Kahve']);
  });

  it('tür başka seçilince alt bölme silinir, üst çiftsiz plise olur; geri al ikisini döndürür', () => {
    const { wid, id } = pliseWithDouble();
    ms().setLayerOptions(wid, id, { kind: 'slim' });
    expect(layers()).toHaveLength(1);
    expect(layers()[0]).toMatchObject({ id, pairId: null, pairPart: null, options: { kind: 'slim' } });
    ms().undo();
    expect(layers()).toHaveLength(2);
    expect((layers() as PliseLayer[]).map((layer) => layer.pairPart)).toEqual(['upper', 'lower']);
  });

  it('türü alt bölmeden değiştirmek de alt bölmeyi kaldırır, kalan bölme çiftsiz olur', () => {
    const { wid, id } = pliseWithDouble();
    ms().setLayerOptions(wid, layers()[1].id, { kind: null });
    expect(layers()).toHaveLength(1);
    expect(layers()[0]).toMatchObject({ id, pairId: null, pairPart: null });
  });

  it('alt bölmede girilmiş veri varken kaldırma sorusu: girilmiş veri tespiti ve kaldırılacak bölme', () => {
    const { wid, id } = pliseWithDouble();
    const lower = layers()[1];
    expect(layerHasEnteredData(lower)).toBe(false);
    expect(pliseLowerRemovedBy(layers(), id, { kind: 'slim' })?.id).toBe(lower.id);
    expect(pliseLowerRemovedBy(layers(), id, { frameColor: 'Beyaz' })).toBeNull();
    expect(pliseLowerRemovedBy(layers(), id, { kind: 'double' })).toBeNull();

    ms().setProductSize(wid, lower.id, 'width', 90);
    expect(layerHasEnteredData(layers()[1])).toBe(true);
    ms().setProductSize(wid, lower.id, 'width', null);
    expect(layerHasEnteredData(layers()[1])).toBe(false);
    ms().setNote(wid, { kind: 'product', layerId: lower.id }, 'not');
    expect(layerHasEnteredData(layers()[1])).toBe(true);
    ms().setNote(wid, { kind: 'product', layerId: lower.id }, '');
    ms().setLayerUnitPrice(wid, lower.id, 100);
    expect(layerHasEnteredData(layers()[1])).toBe(true);
  });

  it('çiftli plise: bir bölmeyi silmek ikisini götürür', () => {
    const { wid } = pliseWithDouble();
    ms().removeProductLayer(wid, layers()[1].id);
    expect(layers()).toHaveLength(0);
  });

  it('çiftli plise yeniden çiftli seçilince (aynı yama) no-op', () => {
    const { wid, id } = pliseWithDouble();
    const before = ms().orders;
    ms().setLayerOptions(wid, id, { kind: 'double' });
    expect(ms().orders).toBe(before);
  });
});
