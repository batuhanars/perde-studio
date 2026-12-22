import { defaultShopSettings } from '@shared/domain/catalog';
import { buildOrderDocument, type DocLine, type QuoteDocument } from '@shared/domain/document';
import { followVariantQuantity, variantAddonOf } from '@shared/domain/layerAddons';
import { orderMoney } from '@shared/domain/orderSummary';
import { layerTotal } from '@shared/domain/pricing';
import type { LayerAddon, ProductLayer } from '@shared/domain/types';
import { useCatalogStore } from './catalogStore';
import { useMeasurementStore } from './measurementStore';

// Teslim Revize AN: tür farkı (pizza modeli). Tür fiyatı katalog fiyatının yerine geçmez, ayrı `variant` ek kalemi olur.

const BOX = 412;
const T0 = '2026-11-07T08:00:00.000Z';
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

function win() {
  const room = ms().rooms.find((r) => r.id === ms().selectedRoomId)!;
  return room.windows[room.windows.length - 1];
}
const layerAt = (index: number): ProductLayer => win().productLayers[index];
const variantAddons = (index: number): LayerAddon[] => layerAt(index).addons.filter((addon) => addon.source === 'variant');

function mechanicalWindow(type: 'jaluzi' | 'plise', width = 100, height = 200): string {
  ms().addWindow(BOX);
  const w = win();
  ms().addMechanical(w.id, type);
  ms().setProductSize(w.id, layerAt(0).id, 'width', width);
  ms().setProductSize(w.id, layerAt(0).id, 'height', height);
  return w.id;
}

function picasso(unitPrice = 1000): string {
  return cat().addFabric({ category: 'mechanical', brand: 'Taç', model: 'Picasso', color: '', unit: 'm2', unitPrice }, T0)!;
}

beforeEach(() => {
  resetStores();
});

describe('jaluzi: tür farkı kalemi', () => {
  it('ücretli tür kalem açar (ad, birim, fiyat kopyası, miktar = katman miktarı); birim fiyat ve birim değişmez', () => {
    const wid = mechanicalWindow('jaluzi');
    ms().setLayerFabric(wid, layerAt(0).id, picasso());
    const variant = cat().addProductVariant('jaluzi', 'Ahşap 25 mm', '500')!;
    ms().setLayerVariant(wid, layerAt(0).id, variant);
    expect(layerAt(0).pricing).toMatchObject({ variantId: variant, unitPrice: 1000, quantity: 2 });
    expect(layerAt(0).pricing).not.toHaveProperty('unit');
    expect(layerAt(0).addons).toHaveLength(1);
    expect(layerAt(0).addons[0]).toMatchObject({ source: 'variant', name: 'Ahşap 25 mm farkı', unit: 'm2', quantity: 2, unitPrice: 500, supplyStatus: 'not_ordered' });
  });

  it('tür değişimi kalemi değiştirir (tek kalem), kaldırma siler; fark kalemi ek kalemlerin en başında', () => {
    const wid = mechanicalWindow('jaluzi');
    ms().addLayerAddon(wid, layerAt(0).id, { name: 'Korniş', unit: 'mt', quantity: 1, unitPrice: 50 });
    const a = cat().addProductVariant('jaluzi', 'A', '500')!;
    const b = cat().addProductVariant('jaluzi', 'B', '300')!;
    ms().setLayerVariant(wid, layerAt(0).id, a);
    expect(layerAt(0).addons.map((addon) => addon.name)).toEqual(['A farkı', 'Korniş']);
    const firstId = layerAt(0).addons[0].id;
    ms().setLayerVariant(wid, layerAt(0).id, b);
    expect(layerAt(0).addons.map((addon) => addon.name)).toEqual(['B farkı', 'Korniş']);
    expect(layerAt(0).addons[0].id).not.toBe(firstId);
    ms().setLayerVariant(wid, layerAt(0).id, null);
    expect(layerAt(0).addons.map((addon) => addon.name)).toEqual(['Korniş']);
  });

  it('ücretsiz tür (null ve 0) kalem açmaz; ücretliden ücretsize geçiş var olan kalemi siler', () => {
    const wid = mechanicalWindow('jaluzi');
    const paid = cat().addProductVariant('jaluzi', 'Ücretli', '500')!;
    const nul = cat().addProductVariant('jaluzi', 'Boş', '')!;
    const zero = cat().addProductVariant('jaluzi', 'Sıfır', '0')!;
    ms().setLayerVariant(wid, layerAt(0).id, nul);
    expect(variantAddons(0)).toEqual([]);
    ms().setLayerVariant(wid, layerAt(0).id, zero);
    expect(variantAddons(0)).toEqual([]);
    ms().setLayerVariant(wid, layerAt(0).id, paid);
    expect(variantAddons(0)).toHaveLength(1);
    ms().setLayerVariant(wid, layerAt(0).id, zero);
    expect(variantAddons(0)).toEqual([]);
    expect(layerAt(0).pricing.variantId).toBe(zero);
  });

  it('ustanın sildiği kalem ilgisiz değişiklikte geri gelmez; düzelttiği fiyat korunur', () => {
    const wid = mechanicalWindow('jaluzi');
    const variant = cat().addProductVariant('jaluzi', 'A', '500')!;
    ms().setLayerVariant(wid, layerAt(0).id, variant);
    const addon = layerAt(0).addons[0];
    ms().updateLayerAddon(wid, layerAt(0).id, addon.id, { name: addon.name, unit: addon.unit, quantity: addon.quantity, unitPrice: 450 });
    ms().setLayerVariant(wid, layerAt(0).id, variant); // aynı tür: no-op
    expect(layerAt(0).addons[0]).toMatchObject({ id: addon.id, unitPrice: 450 });
    ms().removeLayerAddon(wid, layerAt(0).id, addon.id);
    ms().setProductSize(wid, layerAt(0).id, 'width', 120);
    ms().setLayerUnitPrice(wid, layerAt(0).id, 10);
    ms().setLayerVariant(wid, layerAt(0).id, variant);
    expect(variantAddons(0)).toEqual([]);
  });

  it('birim: m² ↔ m² katman miktarı, adet → 1, mt ↔ m² katman → boş', () => {
    const wid = mechanicalWindow('jaluzi');
    const m2 = cat().addProductVariant('jaluzi', 'M2', '10', 'm2')!;
    const adet = cat().addProductVariant('jaluzi', 'Adet', '10', 'adet')!;
    const mt = cat().addProductVariant('jaluzi', 'Mt', '10', 'mt')!;
    ms().setLayerVariant(wid, layerAt(0).id, m2);
    expect(variantAddons(0)[0]).toMatchObject({ unit: 'm2', quantity: 2 });
    ms().setLayerVariant(wid, layerAt(0).id, adet);
    expect(variantAddons(0)[0]).toMatchObject({ unit: 'adet', quantity: 1 });
    ms().setLayerVariant(wid, layerAt(0).id, mt);
    expect(variantAddons(0)[0]).toMatchObject({ unit: 'mt', quantity: null });
  });

  it('miktar takibi: otomatik öneri değişince kalem izler; ustanın düzelttiği miktar korunur; birim farklıysa dokunulmaz', () => {
    const wid = mechanicalWindow('jaluzi', 100, 200);
    const m2 = cat().addProductVariant('jaluzi', 'M2', '500')!;
    ms().setLayerVariant(wid, layerAt(0).id, m2);
    expect(variantAddons(0)[0].quantity).toBe(2);
    ms().setProductSize(wid, layerAt(0).id, 'width', 150);
    expect(layerAt(0).pricing.quantity).toBe(3);
    expect(variantAddons(0)[0].quantity).toBe(3);

    // Usta fark miktarını 2 yapar: ölçü değişince 2 kalır.
    const addon = variantAddons(0)[0];
    ms().updateLayerAddon(wid, layerAt(0).id, addon.id, { name: addon.name, unit: addon.unit, quantity: 2, unitPrice: addon.unitPrice });
    ms().setProductSize(wid, layerAt(0).id, 'width', 200);
    expect(layerAt(0).pricing.quantity).toBe(4);
    expect(variantAddons(0)[0].quantity).toBe(2);

    // Elle katman miktarı: kalem miktarı katmanın eski miktarına eşitse izler.
    const eq = cat().addProductVariant('jaluzi', 'Eş', '100')!;
    ms().setLayerVariant(wid, layerAt(0).id, eq);
    expect(variantAddons(0)[0].quantity).toBe(4);
    ms().setLayerQuantity(wid, layerAt(0).id, 5);
    expect(variantAddons(0)[0].quantity).toBe(5);
    ms().resetLayerQuantity(wid, layerAt(0).id);
    expect(layerAt(0).pricing.quantity).toBe(4);
    expect(variantAddons(0)[0].quantity).toBe(4);

    // Birim farklı (adet türü, miktar 1): katman miktarı değişince dokunulmaz.
    const adet = cat().addProductVariant('jaluzi', 'Adet', '100', 'adet')!;
    ms().setLayerVariant(wid, layerAt(0).id, adet);
    ms().setProductSize(wid, layerAt(0).id, 'width', 100);
    expect(variantAddons(0)[0]).toMatchObject({ unit: 'adet', quantity: 1 });
  });

  it('toplamlar: layerTotal ve sipariş toplamı fark kalemini içerir (1000 × 2 + 500 × 2)', () => {
    const wid = mechanicalWindow('jaluzi');
    ms().setLayerFabric(wid, layerAt(0).id, picasso(1000));
    const variant = cat().addProductVariant('jaluzi', 'A', '500')!;
    ms().setLayerVariant(wid, layerAt(0).id, variant);
    expect(layerTotal(layerAt(0))).toBe(3000);
    expect(orderMoney(ms().orders[0]).listTotal).toBe(3000);
  });

  it('tek geri al adımı kalemi ve türü birlikte geri alır', () => {
    const wid = mechanicalWindow('jaluzi');
    const variant = cat().addProductVariant('jaluzi', 'A', '500')!;
    ms().setLayerVariant(wid, layerAt(0).id, variant);
    ms().undo();
    expect(layerAt(0).pricing.variantId).toBeNull();
    expect(layerAt(0).addons).toEqual([]);
  });

  it('eski veri: variantId\'li katman yüklenince kalem eklenmez, unitPrice aynı; ilgisiz değişiklik de eklemez; aynı tür yeniden seçilince no-op', () => {
    const wid = mechanicalWindow('jaluzi');
    const variant = cat().addProductVariant('jaluzi', 'A', '500')!;
    ms().setLayerUnitPrice(wid, layerAt(0).id, 950);
    // Eski kayıt: tür seçili, fiyat tür fiyatıyla ezilmiş, kalem yok.
    useMeasurementStore.setState((state) => ({
      orders: state.orders.map((order) => ({
        ...order,
        rooms: order.rooms.map((room) => ({
          ...room,
          windows: room.windows.map((w) => ({ ...w, productLayers: w.productLayers.map((layer) => ({ ...layer, pricing: { ...layer.pricing, variantId: variant } })) as typeof w.productLayers })),
        })),
      })),
    }));
    ms().setProductSize(wid, layerAt(0).id, 'width', 130);
    ms().setLayerQuantity(wid, layerAt(0).id, 3);
    expect(variantAddons(0)).toEqual([]);
    expect(layerAt(0).pricing).toMatchObject({ variantId: variant, unitPrice: 950 });
    const before = ms().orders;
    ms().setLayerVariant(wid, layerAt(0).id, variant);
    expect(ms().orders).toBe(before);
    // Türü yeniden seçmek (başka türe geçince) yeni kural: kalem açılır, birim fiyata yine dokunulmaz.
    const other = cat().addProductVariant('jaluzi', 'B', '300')!;
    ms().setLayerVariant(wid, layerAt(0).id, other);
    expect(layerAt(0).pricing.unitPrice).toBe(950);
    expect(variantAddons(0)).toHaveLength(1);
  });

  it('kilitli siparişte yeni yollar no-op', () => {
    const wid = mechanicalWindow('jaluzi');
    const variant = cat().addProductVariant('jaluzi', 'A', '500')!;
    ms().lockOrder(ms().orders[0].id, T0);
    const before = ms().orders;
    ms().setLayerVariant(wid, layerAt(0).id, variant);
    expect(ms().orders).toBe(before);
  });
});

describe('plise: tür farkı kalemi', () => {
  function pliseWindow(): string {
    return mechanicalWindow('plise', 100, 200);
  }

  it('ücretli tür seçimi kalem açar, değişim değiştirir, ücretsiz türe geçiş siler; satırı olmayan tür ücretsiz', () => {
    const wid = pliseWindow();
    expect(cat().setPliseKindPrice('slim', '400', 'adet')).toEqual({ ok: true });
    expect(cat().setPliseKindPrice('hook', '250', 'm2')).toEqual({ ok: true });
    ms().setLayerOptions(wid, layerAt(0).id, { kind: 'slim' });
    expect(layerAt(0).addons).toHaveLength(1);
    expect(layerAt(0).addons[0]).toMatchObject({ source: 'variant', name: 'Slim farkı', unit: 'adet', quantity: 1, unitPrice: 400 });
    expect(layerAt(0).pricing.variantId).toBeNull();
    ms().setLayerOptions(wid, layerAt(0).id, { kind: 'hook' });
    expect(layerAt(0).addons).toHaveLength(1);
    expect(layerAt(0).addons[0]).toMatchObject({ name: 'Kancalı farkı', unit: 'm2', quantity: 2, unitPrice: 250 });
    ms().setLayerOptions(wid, layerAt(0).id, { kind: 'screwed' }); // satırı yok: ücretsiz
    expect(variantAddons(0)).toEqual([]);
    ms().setLayerOptions(wid, layerAt(0).id, { kind: 'hook' });
    expect(variantAddons(0)).toHaveLength(1);
    expect(cat().setPliseKindPrice('hook', '', 'm2')).toEqual({ ok: true });
    ms().setLayerOptions(wid, layerAt(0).id, { kind: 'slim' });
    ms().setLayerOptions(wid, layerAt(0).id, { kind: 'hook' }); // artık ücretsiz
    expect(variantAddons(0)).toEqual([]);
  });

  it('Çiftli Sistem: yalnız üst bölmede tek kalem; miktar ilk bölmeyi izler; çıkışta kalem yeni türe göre', () => {
    const wid = pliseWindow();
    cat().setPliseKindPrice('double', '250', 'm2');
    cat().setPliseKindPrice('slim', '400', 'adet');
    ms().setLayerOptions(wid, layerAt(0).id, { kind: 'double' });
    expect(win().productLayers).toHaveLength(2);
    expect(layerAt(0)).toMatchObject({ pairPart: 'upper' });
    expect(layerAt(1)).toMatchObject({ pairPart: 'lower' });
    expect(variantAddons(0)).toHaveLength(1);
    expect(variantAddons(0)[0]).toMatchObject({ name: 'Çiftli Sistem farkı', unit: 'm2', quantity: 2, unitPrice: 250 });
    expect(variantAddons(1)).toEqual([]);
    // Çiftte tek ölçü: ölçü değişince üst bölmenin kalemi izler.
    ms().setProductSize(wid, layerAt(0).id, 'width', 150);
    expect(variantAddons(0)[0].quantity).toBe(3);
    expect(variantAddons(1)).toEqual([]);
    // Tür yamasını alt bölmeye yazmak da kalemi çoğaltmaz.
    ms().setLayerOptions(wid, layerAt(1).id, { frameColor: 'Beyaz' });
    expect(variantAddons(0)).toHaveLength(1);
    expect(variantAddons(1)).toEqual([]);
    // Çiftten çıkış: alt bölme gider, kalan bölmede yalnız yeni türün kalemi.
    ms().setLayerOptions(wid, layerAt(0).id, { kind: 'slim' });
    expect(win().productLayers).toHaveLength(1);
    expect(layerAt(0).addons.map((addon) => addon.name)).toEqual(['Slim farkı']);
  });

  it('Çiftli Sistem tek geri al adımında kalemle birlikte geri alınır', () => {
    const wid = pliseWindow();
    cat().setPliseKindPrice('double', '250', 'm2');
    ms().setLayerOptions(wid, layerAt(0).id, { kind: 'double' });
    expect(variantAddons(0)).toHaveLength(1);
    ms().undo();
    expect(win().productLayers).toHaveLength(1);
    expect(layerAt(0).addons).toEqual([]);
  });

  it('Çiftli Sistem alt bölmeden çıkış: alt bölme gidince kalan üst bölmenin kalemi değişir', () => {
    const wid = pliseWindow();
    cat().setPliseKindPrice('double', '250', 'm2');
    cat().setPliseKindPrice('slim', '400', 'adet');
    ms().setLayerOptions(wid, layerAt(0).id, { kind: 'double' });
    ms().setLayerOptions(wid, layerAt(1).id, { kind: 'slim' });
    expect(win().productLayers).toHaveLength(1);
    expect(layerAt(0).addons.map((addon) => addon.name)).toEqual(['Slim farkı']);
  });

  it('plise tür fiyatı katmanın birim fiyatına dokunmaz; fark toplama girer', () => {
    const wid = pliseWindow();
    cat().setPliseKindPrice('slim', '400', 'adet');
    ms().setLayerUnitPrice(wid, layerAt(0).id, 1000);
    ms().setLayerOptions(wid, layerAt(0).id, { kind: 'slim' });
    expect(layerAt(0).pricing.unitPrice).toBe(1000);
    expect(layerTotal(layerAt(0))).toBe(2 * 1000 + 400);
  });

  it('kilitli siparişte tür değişimi no-op', () => {
    const wid = pliseWindow();
    cat().setPliseKindPrice('slim', '400', 'adet');
    ms().lockOrder(ms().orders[0].id, T0);
    const before = ms().orders;
    ms().setLayerOptions(wid, layerAt(0).id, { kind: 'slim' });
    expect(ms().orders).toBe(before);
  });
});

describe('saf kural: followVariantQuantity', () => {
  it('kalem yoksa ya da miktar değişmediyse aynı katmanı döner', () => {
    const wid = mechanicalWindow('jaluzi');
    const layer = layerAt(0);
    expect(followVariantQuantity(layer, layer)).toBe(layer);
    expect(variantAddonOf(layer)).toBeUndefined();
    void wid;
    const moved = { ...layer, pricing: { ...layer.pricing, quantity: 9 } } as ProductLayer;
    expect(followVariantQuantity(layer, moved)).toBe(moved);
  });
});

describe('belgeler', () => {
  function documents() {
    const wid = mechanicalWindow('jaluzi');
    ms().setLayerFabric(wid, layerAt(0).id, picasso(1000));
    const variant = cat().addProductVariant('jaluzi', 'Ahşap 25 mm', '500')!;
    ms().setLayerVariant(wid, layerAt(0).id, variant);
    ms().addLayerAddon(wid, layerAt(0).id, { name: 'Korniş', unit: 'mt', quantity: 1, unitPrice: 50 });
    const input = {
      order: ms().orders[0],
      customer: { name: 'Ayşe', address: null, phone: null },
      shop: defaultShopSettings(),
      fabrics: cat().fabrics,
      pleatTypes: [],
      variants: cat().productVariants,
    };
    return { quote: buildOrderDocument(input, 'quote') as QuoteDocument, production: buildOrderDocument(input, 'production') };
  }

  it('teklif fark satırını basar (ayrı satır, perde satırının hemen altı); föy basmaz, geri kalan satırlar aynı', () => {
    const { quote, production } = documents();
    const quoteLines: DocLine[] = quote.rooms[0].windows[0].lines;
    expect(quoteLines).toHaveLength(3);
    expect(quoteLines[1]).toMatchObject({ label: expect.stringContaining('Jaluzi'), unitPrice: expect.any(String) });
    expect(quoteLines.map((line) => line.fabric)).toEqual(['Taç – Picasso', 'Ahşap 25 mm farkı', 'Korniş']);
    const productionLines = production.rooms[0].windows[0].lines;
    expect(productionLines).toHaveLength(2);
    // Föyde ürün satırı: kayıt adı, altında tür adı (fabricSub).
    expect(productionLines.map((line) => line.fabric)).toEqual(['Taç – Picasso', 'Korniş']);
    expect(JSON.stringify(production)).not.toContain('"unitPrice"');
  });
});
