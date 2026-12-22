import { defaultShopSettings } from '@shared/domain/catalog';
import { variantAddonOf } from '@shared/domain/layerAddons';
import { layerQuantityUnit } from '@shared/domain/pricing';
import { canApplyPricingToPeers, pricingPeers } from '@shared/domain/pricingPeers';
import { isMechanicalLayer } from '@shared/domain/product';
import type { ProductLayer } from '@shared/domain/types';
import { useCatalogStore } from './catalogStore';
import { useMeasurementStore } from './measurementStore';

// Teslim Revize AV2: fiyat penceresinde "Hepsine Uygula". Aynı penceredeki eş satırlara katalog, fiyat, birim, tür, pile kopyalanır.

const BOX = 412;
const T0 = '2026-11-22T08:00:00.000Z';
const ms = () => useMeasurementStore.getState();
const cat = () => useCatalogStore.getState();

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
  useCatalogStore.setState({ brands: [], fabrics: [], pleatTypes: [], productVariants: [], contractClauses: [], settings: defaultShopSettings() });
  ms().createOrder('test-customer');
  ms().addRoom();
}

function currentRoom() {
  return ms().rooms.find((r) => r.id === ms().selectedRoomId)!;
}
const win = () => currentRoom().windows[currentRoom().windows.length - 1];
const layers = (): ProductLayer[] => win().productLayers;
const partOf = (layer: ProductLayer) => (isMechanicalLayer(layer) ? layer.pairPart : null);
const optionsOf = (layer: ProductLayer) => ('options' in layer ? layer.options : null);
const byType = (type: ProductLayer['type']) => layers().filter((layer) => layer.type === type);

/** Boyutları verilmiş mekanik: ölçüden m² önerisi çıkar. */
function addSized(type: 'plise' | 'jaluzi', width: number, height: number): ProductLayer {
  ms().addMechanical(win().id, type);
  const layer = layers()[layers().length - 1];
  ms().setProductSize(win().id, layer.id, 'width', width);
  ms().setProductSize(win().id, layer.id, 'height', height);
  return layers()[layers().length - 1];
}

const m2Fabric = (model = 'Gold', unitPrice: number | null = 1000) =>
  cat().addFabric({ category: 'mechanical', brand: 'Taç', model, color: '', unit: 'm2', unitPrice }, T0)!;

beforeEach(() => {
  resetStores();
  ms().addWindow(BOX);
});

describe('pricingPeers: eş kuralı', () => {
  it('5 plise (biri çiftli üst/alt): kaynak hariç hepsi; plise + jaluzi karışık: yalnız pliseler', () => {
    const wid = win().id;
    for (let i = 0; i < 4; i += 1) addSized('plise', 100 + i, 200);
    addSized('jaluzi', 100, 200);
    ms().setLayerOptions(wid, byType('plise')[3].id, { kind: 'double' });
    const plises = byType('plise');
    expect(plises).toHaveLength(5); // 3 tek + çiftli üst/alt
    const source = plises[0];
    const peers = pricingPeers(win(), source.id);
    expect(peers.map((p) => p.id).sort()).toEqual(plises.slice(1).map((p) => p.id).sort());
    expect(peers.every((p) => p.type === 'plise')).toBe(true);
    // Çiftli plisenin üst bölmesi alt bölmesinin ve tek pliselerin eşi.
    const upper = plises.find((p) => partOf(p) === 'upper')!;
    expect(pricingPeers(win(), upper.id)).toHaveLength(4);
  });

  it('tül stor: tül bölmesi yalnız tül bölmelerini, stor bölmesi yalnız stor bölmelerini görür', () => {
    const wid = win().id;
    ms().addMechanical(wid, 'tul_stor');
    ms().addMechanical(wid, 'tul_stor');
    const all = byType('tul_stor');
    expect(all).toHaveLength(4);
    const tulParts = all.filter((l) => partOf(l) === 'tul');
    const storParts = all.filter((l) => partOf(l) === 'stor');
    expect(pricingPeers(win(), tulParts[0].id).map((p) => p.id)).toEqual([tulParts[1].id]);
    expect(pricingPeers(win(), storParts[0].id).map((p) => p.id)).toEqual([storParts[1].id]);
  });

  it('sağ ve sol fonlar eş; başka penceredeki plise yok; olmayan kaynağın eşi yok', () => {
    const wid = win().id;
    ms().addFonPair(wid);
    const fons = byType('fon');
    expect(pricingPeers(win(), fons[0].id).map((p) => p.id)).toEqual([fons[1].id]);
    expect(pricingPeers(win(), 'yok')).toEqual([]);
    addSized('plise', 100, 200);
    const first = byType('plise')[0];
    ms().addWindow(BOX);
    addSized('plise', 100, 200);
    expect(pricingPeers(currentRoom().windows[0], first.id)).toEqual([]);
  });
});

describe('canApplyPricingToPeers: düğme görünme şartı', () => {
  it('eş yoksa, kayıt da fiyat da boşsa ya da kilitliyken yok', () => {
    const first = addSized('plise', 100, 200);
    expect(canApplyPricingToPeers(win(), layers()[0], false)).toBe(false); // eş yok
    addSized('plise', 100, 200);
    expect(canApplyPricingToPeers(win(), layers()[0], false)).toBe(false); // kayıt da fiyat da boş
    ms().setLayerUnitPrice(win().id, first.id, 500);
    expect(canApplyPricingToPeers(win(), layers()[0], false)).toBe(true);
    expect(canApplyPricingToPeers(win(), layers()[0], true)).toBe(false); // kilitli
    ms().setLayerUnitPrice(win().id, first.id, null);
    ms().setLayerFabric(win().id, first.id, m2Fabric('Nova', null));
    expect(canApplyPricingToPeers(win(), layers()[0], false)).toBe(true); // yalnız kayıt
  });
});

describe('applyPricingToPeers', () => {
  it('kayıt + fiyat kopyalanır; miktar kendi ölçüsünden; not, seçenek, manuel ek kalem, dahil anahtarı aynen; dolu hedef ezilir', () => {
    const wid = win().id;
    addSized('plise', 100, 200);
    addSized('plise', 150, 250);
    addSized('plise', 120, 210);
    const [a, b, c] = byType('plise');
    // b hedefinde farklı kayıt, not, seçenek, ek kalem, dahil değil.
    ms().setLayerFabric(wid, b.id, m2Fabric('Eski', 300));
    ms().setNote(wid, { kind: 'product', layerId: b.id }, 'hedef notu');
    ms().setLayerOptions(wid, b.id, { kind: 'slim' });
    ms().addLayerAddon(wid, b.id, { name: 'Montaj', unit: 'adet', quantity: 1, unitPrice: 50 });
    ms().setLayerIncluded(wid, b.id, false);
    const before = byType('plise')[1];
    const gold = m2Fabric('Gold', 1000);
    ms().setLayerFabric(wid, a.id, gold);
    ms().setLayerUnitPrice(wid, a.id, 1200); // elle düzeltilmiş kaynak fiyatı
    expect(ms().applyPricingToPeers(wid, a.id)).toBe(2);
    const [source, b2, c2] = byType('plise');
    for (const peer of [b2, c2]) expect(peer.pricing).toMatchObject({ fabricId: gold, unitPrice: 1200 });
    // Miktar kendi ölçüsünden (m²): 1,5 x 2,5 ve 1,2 x 2,1.
    expect(b2.pricing.quantity).toBeCloseTo(3.75, 5);
    expect(c2.pricing.quantity).toBeCloseTo(2.52, 5);
    expect(b2.pricing.quantityManual).toBe(false);
    // Kopyalanmayanlar.
    expect(b2.note).toBe(before.note);
    expect(optionsOf(b2)).toEqual(optionsOf(before));
    expect(optionsOf(b2)).toMatchObject({ kind: 'slim' });
    expect(b2.addons.map((x) => x.name)).toEqual(['Montaj']);
    expect(b2.included).toBe(false);
    expect(c2.included).toBe(c.included);
    expect(source.pricing).toMatchObject({ fabricId: gold, unitPrice: 1200 }); // kaynak aynen
  });

  it('birim değişen hedefte miktar yeniden önerilir (elle miktar korunmaz)', () => {
    const wid = win().id;
    const a = addSized('plise', 100, 200);
    const b = addSized('plise', 100, 200);
    ms().setLayerQuantity(wid, b.id, 7);
    const adetFabric = cat().addFabric({ category: 'mechanical', brand: 'Taç', model: 'Adetli', color: '', unit: 'adet', unitPrice: 90 }, T0)!;
    ms().setLayerFabric(wid, a.id, adetFabric);
    ms().applyPricingToPeers(wid, a.id);
    const peer = byType('plise')[1];
    expect(layerQuantityUnit(peer)).toBe('adet');
    expect(peer.pricing.unit).toBe('adet');
    expect(peer.pricing.quantityManual).toBe(false);
    expect(peer.pricing.quantity).not.toBe(7);
  });

  it('birim aynıysa hedefin elle miktarı korunur', () => {
    const wid = win().id;
    const a = addSized('plise', 100, 200);
    const b = addSized('plise', 100, 200);
    ms().setLayerQuantity(wid, b.id, 7);
    ms().setLayerFabric(wid, a.id, m2Fabric());
    ms().applyPricingToPeers(wid, a.id);
    expect(byType('plise')[1].pricing).toMatchObject({ quantity: 7, quantityManual: true });
  });

  it('jaluzi: tür kopyalanır ve tür farkı kalemi hedefte kurulur (tür seçmekle aynı sonuç)', () => {
    const wid = win().id;
    const a = addSized('jaluzi', 100, 200);
    addSized('jaluzi', 150, 200);
    const variant = cat().addProductVariant('jaluzi', 'Ahşap 25 mm', '500')!;
    ms().setLayerFabric(wid, a.id, m2Fabric());
    ms().setLayerVariant(wid, a.id, variant);
    ms().applyPricingToPeers(wid, a.id);
    const peer = byType('jaluzi')[1];
    expect(peer.pricing.variantId).toBe(variant);
    expect(variantAddonOf(peer)).toMatchObject({ source: 'variant', name: 'Ahşap 25 mm farkı', unitPrice: 500, quantity: 3 });
  });

  it('fon çifti: pile türü kopyalanır', () => {
    const wid = win().id;
    ms().addFonPair(wid);
    cat().addPleatType("3'lü", '3');
    const pleatId = cat().pleatTypes[0].id;
    const [first] = byType('fon');
    ms().setLayerPleat(wid, first.id, pleatId);
    ms().setLayerUnitPrice(wid, first.id, 400);
    expect(ms().applyPricingToPeers(wid, first.id)).toBe(1);
    expect(byType('fon')[1].pricing).toMatchObject({ pleatTypeId: pleatId, unitPrice: 400 });
  });

  it('rustik: birim (adet) kopyalanır', () => {
    const wid = win().id;
    ms().addRustik(wid);
    ms().addRustik(wid);
    const [first] = byType('rustik');
    const adet = cat().addFabric({ category: 'fabric', brand: 'Taç', model: 'Korniş', color: '', unit: 'adet', unitPrice: 120 }, T0)!;
    ms().setLayerFabric(wid, first.id, adet);
    expect(ms().applyPricingToPeers(wid, first.id)).toBe(1);
    expect(byType('rustik')[1].pricing).toMatchObject({ fabricId: adet, unitPrice: 120, unit: 'adet' });
  });

  it('tül stor: tül bölmesinin fiyatı stor bölmesine gitmez', () => {
    const wid = win().id;
    ms().addMechanical(wid, 'tul_stor');
    ms().addMechanical(wid, 'tul_stor');
    const tulParts = byType('tul_stor').filter((l) => partOf(l) === 'tul');
    ms().setLayerUnitPrice(wid, tulParts[0].id, 321);
    expect(ms().applyPricingToPeers(wid, tulParts[0].id)).toBe(1);
    const after = byType('tul_stor');
    expect(after.filter((l) => partOf(l) === 'stor').every((l) => l.pricing.unitPrice === null)).toBe(true);
    expect(after.filter((l) => partOf(l) === 'tul').map((l) => l.pricing.unitPrice)).toEqual([321, 321]);
  });

  it('tek mutate (tek geri alma); kopyalanacak bir şey yokken no-op; diğer pencere değişmez', () => {
    const wid = win().id;
    const a = addSized('plise', 100, 200);
    addSized('plise', 100, 200);
    addSized('plise', 100, 200);
    ms().setLayerFabric(wid, a.id, m2Fabric());
    const beforeOrders = ms().orders;
    expect(ms().applyPricingToPeers(wid, a.id)).toBe(2);
    expect(ms().orders).not.toBe(beforeOrders);
    ms().undo(); // tek adım: ikisi birden geri gelir
    expect(byType('plise').slice(1).every((l) => l.pricing.fabricId === null)).toBe(true);
    // Kopyalanacak bir şey yok: kaynak boş.
    const empty = byType('plise')[1];
    const snapshot = ms().orders;
    expect(ms().applyPricingToPeers(wid, empty.id)).toBe(0);
    expect(ms().orders).toBe(snapshot);
    // Başka pencere değişmez.
    const firstWindow = currentRoom().windows[0];
    ms().addWindow(BOX);
    const other = addSized('plise', 100, 200);
    ms().setLayerFabric(win().id, other.id, m2Fabric('Başka'));
    expect(ms().applyPricingToPeers(win().id, other.id)).toBe(0);
    expect(currentRoom().windows[0]).toBe(firstWindow);
  });

  it('kilitli siparişte hiçbir şey yazmaz', () => {
    const wid = win().id;
    const a = addSized('plise', 100, 200);
    addSized('plise', 100, 200);
    ms().setLayerFabric(wid, a.id, m2Fabric());
    ms().lockOrder(ms().selectedOrderId!, T0);
    const before = ms().orders;
    expect(ms().applyPricingToPeers(wid, a.id)).toBe(0);
    expect(ms().orders).toBe(before);
  });
});
