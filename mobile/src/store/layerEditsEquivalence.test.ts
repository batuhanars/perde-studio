import { defaultShopSettings } from '@shared/domain/catalog';
import {
  addFonInRooms, addFonPairInRooms, addGuneslikInRooms, addLayerAddonInRooms, addLayerComponentInRooms,
  addMechanicalInRooms, addMechanicalToEmptyGlassesInRooms, addRustikInRooms, addTulInRooms, addWallpaperInRooms,
  applyPricingToPeersInRooms, removeLayerAddonInRooms, removeProductLayerInRooms, resetLayerQuantityInRooms,
  setLayerChainSideInRooms, setLayerFabricInRooms, setLayerIncludedInRooms, setLayerOptionsInRooms, setLayerPleatInRooms,
  setLayerQuantityInRooms, setLayerUnitPriceInRooms, setLayerVariantInRooms, setMechanicalSegmentInRooms, setNoteInRooms,
  setProductSizeInRooms, setRustikAttachmentsInRooms, updateLayerAddonInRooms, type LayerEditCatalog,
} from '@shared/domain/layerEdits';
import type { Room } from '@shared/domain/types';
import { useCatalogStore } from './catalogStore';
import { useMeasurementStore } from './measurementStore';

/**
 * Web D4a2: ürün eylemleri shared'a taşındı. Her eylem için tablet store sonucu, aynı başlangıç odalarına
 * uygulanan saf fonksiyonla birebir aynı olmalı; kilitli sipariş yazmaz; otomatik miktar kuralı korunur.
 */
const BOX = 412;
const ms = () => useMeasurementStore.getState();
const cs = () => useCatalogStore.getState();
const catalog = (): LayerEditCatalog => ({
  fabrics: cs().fabrics, pleatTypes: cs().pleatTypes, productVariants: cs().productVariants, settings: cs().settings,
});
const win = () => ms().rooms.find((r) => r.id === ms().selectedRoomId)!.windows[0];
const layers = () => win().productLayers;

let orderId: string;
let fabricId: string;
let pleatId: string;

beforeEach(() => {
  useCatalogStore.setState({ brands: [], fabrics: [], pleatTypes: [], productVariants: [], settings: defaultShopSettings() });
  useMeasurementStore.setState({
    orders: [], orderNumberFloor: 0, selectedOrderId: null, rooms: [], selectedRoomId: null,
    selectedWindowId: null, historyByRoom: {}, editingNote: null, editingRoomId: null,
    editingRoomDraft: '', editingRoomSelectAll: false,
  });
  pleatId = cs().addPleatType("3'lü", '3')!;
  cs().setFabricAllowance(20);
  fabricId = cs().addFabric({ category: 'fabric', brand: 'Taç', model: 'Gold', color: 'V2', unit: 'mt', unitPrice: 670 })!;
  orderId = ms().createOrder('c1');
  ms().addRoom();
  ms().addWindow(BOX);
  for (const segment of win().widthSegments) ms().setSegmentWidth(win().id, segment.id, 100);
});

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g;

/** Yeni üretilen kimlikleri (rastgele) ilk görünüş sırasıyla numaralar; var olanlar aynen kalır, bağlantılar (çift, asılma) korunur. */
function normalized(rooms: Room[], known: Set<string>): unknown {
  const seen = new Map<string, string>();
  const text = JSON.stringify(rooms).replace(UUID, (id) => {
    if (known.has(id)) return id;
    if (!seen.has(id)) seen.set(id, `<yeni-${seen.size + 1}>`);
    return seen.get(id)!;
  });
  return JSON.parse(text);
}

function expectSame(act: () => void, pure: (rooms: Room[]) => Room[]) {
  const before = ms().rooms;
  const known = new Set(JSON.stringify(before).match(UUID) ?? []);
  const expected = pure(before);
  act();
  expect(normalized(ms().rooms, known)).toEqual(normalized(expected, known));
}

describe('ekleme: store ↔ shared', () => {
  it('addTul, addFon, addFonPair (sol+sağ ve iç duvar), addGuneslik, addWallpaper', () => {
    const id = win().id;
    expectSame(() => ms().addTul(id), (r) => addTulInRooms(r, id));
    expectSame(() => ms().addFon(id, 'left'), (r) => addFonInRooms(r, id, 'left'));
    expectSame(() => ms().addFonPair(id), (r) => addFonPairInRooms(r, id));
    const inner = win().widthSegments.find((s) => s.kind === 'wall')!.id;
    expectSame(() => ms().addFonPair(id, inner), (r) => addFonPairInRooms(r, id, inner));
    expectSame(() => ms().addGuneslik(id), (r) => addGuneslikInRooms(r, id, catalog()));
    expectSame(() => ms().addWallpaper(id), (r) => addWallpaperInRooms(r, id, catalog()));
  });

  it('addRustik (asılacak tül/fon ile) ve setRustikAttachments', () => {
    const id = win().id;
    ms().addTul(id);
    ms().addFon(id, 'right');
    const [tul, fon] = layers();
    expectSame(() => ms().addRustik(id, [tul.id, 'yok']), (r) => addRustikInRooms(r, id, [tul.id, 'yok'], catalog()));
    const rustik = layers()[2];
    expectSame(() => ms().setRustikAttachments(id, rustik.id, [fon.id]), (r) => setRustikAttachmentsInRooms(r, id, rustik.id, [fon.id]));
  });

  it('addMechanical her tip ve addMechanicalToEmptyGlasses', () => {
    const id = win().id;
    for (const type of ['stor', 'jaluzi', 'tul_stor', 'plise', 'zebra', 'dikey_stor'] as const) {
      expectSame(() => ms().addMechanical(id, type), (r) => addMechanicalInRooms(r, id, type));
    }
    expectSame(() => ms().addMechanicalToEmptyGlasses(id, 'stor'), (r) => addMechanicalToEmptyGlassesInRooms(r, id, 'stor'));
  });
});

describe('fiyat: store ↔ shared', () => {
  it('setLayerFabric (kayıtlı, kayıtsız, null) ve kumaş kullanıldı işareti', () => {
    const id = win().id;
    ms().addTul(id);
    const layerId = layers()[0].id;
    expectSame(() => ms().setLayerFabric(id, layerId, fabricId), (r) => setLayerFabricInRooms(r, id, layerId, fabricId, catalog()).rooms);
    expectSame(() => ms().setLayerFabric(id, layerId, 'yok'), (r) => setLayerFabricInRooms(r, id, layerId, 'yok', catalog()).rooms);
    expectSame(() => ms().setLayerFabric(id, layerId, null), (r) => setLayerFabricInRooms(r, id, layerId, null, catalog()).rooms);
    const result = setLayerFabricInRooms(ms().rooms, id, layerId, fabricId, catalog());
    expect(result.applied).toBe(true);
    expect(setLayerFabricInRooms(ms().rooms, id, layerId, 'yok', catalog())).toEqual({ rooms: ms().rooms, applied: false });
  });

  it('setLayerFabric rustikte mt/adet', () => {
    const id = win().id;
    ms().addRustik(id);
    const layerId = layers()[0].id;
    expectSame(() => ms().setLayerFabric(id, layerId, fabricId), (r) => setLayerFabricInRooms(r, id, layerId, fabricId, catalog()).rooms);
  });

  it('arşivli kumaş seçilemez', () => {
    const id = win().id;
    ms().addTul(id);
    const layerId = layers()[0].id;
    cs().archiveFabric(fabricId);
    const before = ms().rooms;
    ms().setLayerFabric(id, layerId, fabricId);
    expect(ms().rooms).toEqual(before);
    expect(setLayerFabricInRooms(before, id, layerId, fabricId, catalog())).toEqual({ rooms: before, applied: false });
  });

  it('setLayerVariant, setLayerPleat, setLayerQuantity, resetLayerQuantity, setLayerUnitPrice', () => {
    const id = win().id;
    ms().addTul(id);
    const layerId = layers()[0].id;
    const variantId = cs().addProductVariant('tul', 'Pensli', '50')!;
    expectSame(() => ms().setLayerVariant(id, layerId, variantId), (r) => setLayerVariantInRooms(r, id, layerId, variantId, catalog()));
    expectSame(() => ms().setLayerVariant(id, layerId, 'yok'), (r) => setLayerVariantInRooms(r, id, layerId, 'yok', catalog()));
    expectSame(() => ms().setLayerPleat(id, layerId, pleatId), (r) => setLayerPleatInRooms(r, id, layerId, pleatId, catalog()));
    expectSame(() => ms().setLayerPleat(id, layerId, 'yok'), (r) => setLayerPleatInRooms(r, id, layerId, 'yok', catalog()));
    expectSame(() => ms().setLayerQuantity(id, layerId, 5.5), (r) => setLayerQuantityInRooms(r, id, layerId, 5.5, catalog()));
    expectSame(() => ms().setLayerQuantity(id, layerId, -1), (r) => setLayerQuantityInRooms(r, id, layerId, -1, catalog()));
    expectSame(() => ms().setLayerUnitPrice(id, layerId, 99), (r) => setLayerUnitPriceInRooms(r, id, layerId, 99, catalog()));
    expectSame(() => ms().setLayerUnitPrice(id, layerId, NaN), (r) => setLayerUnitPriceInRooms(r, id, layerId, NaN, catalog()));
    expectSame(() => ms().resetLayerQuantity(id, layerId), (r) => resetLayerQuantityInRooms(r, id, layerId, catalog()));
    expect(layers()[0].pricing.quantityManual).toBe(false);
  });

  it('applyPricingToPeers: eş sayısı, kumaş ve kumaş kullanıldı', () => {
    const id = win().id;
    ms().addTul(id);
    ms().addTul(id);
    const [a] = layers();
    ms().setLayerFabric(id, a.id, fabricId);
    ms().setLayerPleat(id, a.id, pleatId);
    const before = ms().rooms;
    const pure = applyPricingToPeersInRooms(before, id, a.id, catalog());
    const count = ms().applyPricingToPeers(id, a.id);
    expect(count).toBe(pure.count);
    expect(count).toBe(1);
    expect(pure.fabricId).toBe(fabricId);
    expect(ms().rooms).toEqual(pure.rooms);
  });

  it('otomatik miktar yalnız girdisi değişen katmanda yeniden hesaplanır (D2)', () => {
    const id = win().id;
    ms().addTul(id);
    ms().addTul(id);
    const [a, b] = layers();
    ms().setLayerPleat(id, a.id, pleatId);
    ms().setLayerPleat(id, b.id, pleatId);
    const qtyB = layers()[1].pricing.quantity;
    cs().setFabricAllowance(50); // ayar değişimi mevcut katmanları yeniden hesaplamaz
    expectSame(() => ms().setProductSize(id, a.id, 'width', 120), (r) => setProductSizeInRooms(r, id, a.id, 'width', 120, catalog()));
    expect(layers()[1].pricing.quantity).toBe(qtyB);
  });
});

describe('ayarlar: store ↔ shared', () => {
  it('setProductSize (çift, rustik, boş), setMechanicalSegment, setLayerChainSide, setLayerIncluded', () => {
    const id = win().id;
    ms().addMechanical(id, 'plise');
    ms().addMechanical(id, 'stor');
    ms().addRustik(id);
    const [plise, stor, rustik] = layers();
    expectSame(() => ms().setProductSize(id, plise.id, 'width', 90), (r) => setProductSizeInRooms(r, id, plise.id, 'width', 90, catalog()));
    expectSame(() => ms().setProductSize(id, plise.id, 'height', null), (r) => setProductSizeInRooms(r, id, plise.id, 'height', null, catalog()));
    expectSame(() => ms().setProductSize(id, rustik.id, 'width', 300), (r) => setProductSizeInRooms(r, id, rustik.id, 'width', 300, catalog()));
    expectSame(() => ms().setProductSize(id, rustik.id, 'height', 300), (r) => setProductSizeInRooms(r, id, rustik.id, 'height', 300, catalog()));
    const glass = win().widthSegments.find((s) => s.kind === 'glass')!.id;
    expectSame(() => ms().setMechanicalSegment(id, stor.id, glass), (r) => setMechanicalSegmentInRooms(r, id, stor.id, glass));
    expectSame(() => ms().setMechanicalSegment(id, stor.id, null), (r) => setMechanicalSegmentInRooms(r, id, stor.id, null));
    expectSame(() => ms().setLayerChainSide(id, stor.id, 'left'), (r) => setLayerChainSideInRooms(r, id, stor.id, 'left'));
    expectSame(() => ms().setLayerIncluded(id, stor.id, false), (r) => setLayerIncludedInRooms(r, id, stor.id, false));
  });

  it('setLayerOptions (stor motor, tül toplama)', () => {
    const id = win().id;
    ms().addMechanical(id, 'stor');
    const stor = layers()[0];
    expectSame(() => ms().setLayerOptions(id, stor.id, { drive: { kind: 'motor' } }), (r) => setLayerOptionsInRooms(r, id, stor.id, { drive: { kind: 'motor' } }, catalog()));
    expectSame(() => ms().setLayerOptions(id, stor.id, { drive: { power: 'electric' } }), (r) => setLayerOptionsInRooms(r, id, stor.id, { drive: { power: 'electric' } }, catalog()));
  });

  it('addLayerComponent', () => {
    const id = win().id;
    ms().addTul(id);
    const tul = layers()[0];
    expectSame(() => ms().addLayerComponent(id, tul.id, 'ribbon', 'Beyaz', null), (r) => addLayerComponentInRooms(r, id, tul.id, 'ribbon', 'Beyaz', null));
  });

  it('ek kalem ekle, güncelle, kaldır', () => {
    const id = win().id;
    ms().addTul(id);
    const tul = layers()[0];
    const input = { name: 'Ek parça', unit: 'adet' as const, quantity: 2, unitPrice: 150 };
    expectSame(() => ms().addLayerAddon(id, tul.id, input), (r) => addLayerAddonInRooms(r, id, tul.id, input));
    const addonId = layers()[0].addons[0].id;
    const next = { ...input, quantity: 3 };
    expectSame(() => ms().updateLayerAddon(id, tul.id, addonId, next), (r) => updateLayerAddonInRooms(r, id, tul.id, addonId, next));
    expectSame(() => ms().removeLayerAddon(id, tul.id, addonId), (r) => removeLayerAddonInRooms(r, id, tul.id, addonId));
  });

  it('removeProductLayer (rustiğe asılı tül, çift bölme) ve setNote (pencere, parça, ürün)', () => {
    const id = win().id;
    ms().addTul(id);
    ms().addRustik(id, [layers()[0].id]);
    ms().addMechanical(id, 'tul_stor');
    const [tul, , stor] = layers();
    expectSame(() => ms().setNote(id, { kind: 'window' }, '  pencere notu '), (r) => setNoteInRooms(r, id, { kind: 'window' }, '  pencere notu '));
    const seg = win().widthSegments[0].id;
    expectSame(() => ms().setNote(id, { kind: 'segment', segmentId: seg }, 'parça'), (r) => setNoteInRooms(r, id, { kind: 'segment', segmentId: seg }, 'parça'));
    expectSame(() => ms().setNote(id, { kind: 'product', layerId: tul.id }, 'ürün'), (r) => setNoteInRooms(r, id, { kind: 'product', layerId: tul.id }, 'ürün'));
    expectSame(() => ms().setNote(id, { kind: 'window' }, '   '), (r) => setNoteInRooms(r, id, { kind: 'window' }, '   '));
    expect(win().note).toBeNull();
    expectSame(() => ms().removeProductLayer(id, tul.id), (r) => removeProductLayerInRooms(r, id, tul.id));
    expectSame(() => ms().removeProductLayer(id, stor.id), (r) => removeProductLayerInRooms(r, id, stor.id));
  });
});

describe('kilitli sipariş', () => {
  it('hiçbir ürün eylemi yazmaz', () => {
    const id = win().id;
    ms().addTul(id);
    const layerId = layers()[0].id;
    ms().lockOrder(orderId, '2026-12-19T10:00:00.000Z');
    const before = ms().rooms;
    ms().addTul(id);
    ms().addFon(id, 'left');
    ms().setLayerFabric(id, layerId, fabricId);
    ms().setLayerPleat(id, layerId, pleatId);
    ms().setLayerQuantity(id, layerId, 3);
    ms().setLayerUnitPrice(id, layerId, 3);
    ms().setProductSize(id, layerId, 'width', 3);
    ms().setNote(id, { kind: 'window' }, 'x');
    ms().removeProductLayer(id, layerId);
    expect(ms().applyPricingToPeers(id, layerId)).toBe(0);
    expect(ms().rooms).toBe(before);
    expect(cs().fabrics.find((f) => f.id === fabricId)).toBeDefined();
  });
});
