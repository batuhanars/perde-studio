import { activeVariantsOf, defaultShopSettings, layerFabricLines, validateProductVariant, type ProductVariant } from '@shared/domain/catalog';
import { buildOrderDocument, type DocLine, type QuoteDocument } from '@shared/domain/document';
import { orderSummaryNotIncluded, orderSummaryRows, summaryRow } from '@shared/domain/orderSummary';
import { variantPriceText } from '@shared/domain/pricing';
import { pricingRowModel } from '../screens/measurement/components/pricingRowModel';
import type { ProductLayer } from '@shared/domain/types';
import { useCatalogStore } from './catalogStore';
import { useMeasurementStore } from './measurementStore';

// Teslim Revize V2: perde türü (katalog, satıra kopya, kayıt bilgi olarak, görünüm).

const BOX = 412;
const T0 = '2026-11-04T08:00:00.000Z';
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

function layerAt(index: number): ProductLayer {
  return win().productLayers[index];
}

/** Genişliği `width` olan tek duvar parçalı pencere + yüksekliği/genişliği girilmiş jaluzi. */
function jaluziWindow(width = 100, height = 121): string {
  ms().addWindow(BOX);
  const w = win();
  ms().addMechanical(w.id, 'jaluzi');
  ms().setProductSize(w.id, layerAt(0).id, 'width', width);
  ms().setProductSize(w.id, layerAt(0).id, 'height', height);
  return w.id;
}

const METAL = { name: 'Metal 16 mm', price: '850' };
const AHSAP = { name: 'Ahşap 25 mm', price: '1.250,5' };

beforeEach(() => {
  resetStores();
});

describe('katalog: tür ekle / düzenle / kaldır', () => {
  it('hazır tür yok; ekler (kırpılmış ad, parseNum ile fiyat), fiyat boş olabilir (null, 0 değil)', () => {
    expect(cat().productVariants).toEqual([]);
    const id = cat().addProductVariant('jaluzi', '  Metal 16 mm ', '850,5')!;
    const free = cat().addProductVariant('jaluzi', 'Kumaş Picasso', '')!;
    expect(cat().productVariants.find((v) => v.id === id)).toEqual({
      id,
      productType: 'jaluzi',
      sortIndex: 0,
      name: 'Metal 16 mm',
      unit: 'm2',
      unitPrice: 850.5,
      optionKey: null,
      archivedAt: null,
    });
    expect(cat().productVariants.find((v) => v.id === free)).toMatchObject({ sortIndex: 1, unitPrice: null });
  });

  it('geçersiz girdi eklenmez: boş ad, ayrıştırılamayan / negatif fiyat, aynı ad (Türkçe büyük/küçük harf duyarsız)', () => {
    cat().addProductVariant('jaluzi', 'Ahşap 25 mm', '900');
    expect(cat().addProductVariant('jaluzi', '   ', '1')).toBeNull();
    expect(cat().addProductVariant('jaluzi', 'X', 'abc')).toBeNull();
    expect(cat().addProductVariant('jaluzi', 'X', '-5')).toBeNull();
    expect(cat().addProductVariant('jaluzi', ' ahşap 25 MM ', '1')).toBeNull();
    expect(cat().productVariants).toHaveLength(1);
    expect(validateProductVariant('Y', '', 'jaluzi', cat().productVariants)).toEqual({ ok: true, name: 'Y', unit: 'm2', unitPrice: null });
  });

  it('düzenler (ad ve fiyat); kendi adıyla kaydedebilir; yok olan için false', () => {
    const id = cat().addProductVariant('jaluzi', METAL.name, METAL.price)!;
    expect(cat().updateProductVariant(id, 'Metal 16 mm', '900')).toBe(true);
    expect(cat().productVariants[0]).toMatchObject({ name: 'Metal 16 mm', unitPrice: 900 });
    expect(cat().updateProductVariant(id, 'Metal 25 mm', '')).toBe(true);
    expect(cat().productVariants[0]).toMatchObject({ name: 'Metal 25 mm', unitPrice: null });
    expect(cat().updateProductVariant('yok', 'A', '1')).toBe(false);
    expect(cat().updateProductVariant(id, '', '1')).toBe(false);
  });

  it('kaldır = arşiv: listeden düşer, kayıt kalır, damga bir kez yazılır, aynı ad yeniden eklenebilir', () => {
    const id = cat().addProductVariant('jaluzi', METAL.name, METAL.price)!;
    expect(cat().archiveProductVariant(id, T0)).toBe(true);
    expect(cat().archiveProductVariant(id, '2026-12-01T00:00:00.000Z')).toBe(true);
    expect(cat().productVariants[0].archivedAt).toBe(T0);
    expect(activeVariantsOf(cat().productVariants, 'jaluzi')).toEqual([]);
    expect(cat().archiveProductVariant('yok')).toBe(false);
    expect(cat().addProductVariant('jaluzi', METAL.name, '1')).not.toBeNull();
  });

  it('liste en yeni üstte; arşivliler ve başka ürün tipi görünmez', () => {
    const a = cat().addProductVariant('jaluzi', 'A', '1')!;
    const b = cat().addProductVariant('jaluzi', 'B', '2')!;
    const c = cat().addProductVariant('jaluzi', 'C', '3')!;
    cat().archiveProductVariant(b);
    expect(activeVariantsOf(cat().productVariants, 'jaluzi').map((v) => v.id)).toEqual([c, a]);
    expect(activeVariantsOf(cat().productVariants, 'stor')).toEqual([]);
  });
});

describe('tür birimi (Teslim Revize AG)', () => {
  it('üç birim için kaydeder, okur; varsayılan m²; fiyat metni birimli', () => {
    const mt = cat().addProductVariant('jaluzi', 'Metreli', '950', 'mt')!;
    const adet = cat().addProductVariant('jaluzi', 'Adetli', '950', 'adet')!;
    const m2 = cat().addProductVariant('jaluzi', 'Metrekareli', '950')!;
    const get = (id: string) => cat().productVariants.find((v) => v.id === id)!;
    expect([get(mt).unit, get(adet).unit, get(m2).unit]).toEqual(['mt', 'adet', 'm2']);
    expect(variantPriceText(get(mt))).toBe('950 TL / mt');
    expect(variantPriceText(get(adet))).toBe('950 TL / adet');
    expect(variantPriceText(get(m2))).toBe('950 TL / m²');
    expect(variantPriceText({ unit: 'mt', unitPrice: null })).toBe('Fiyat girilmedi');
  });

  it('birim değişikliği de değişti sayılır; yalnız birimi farklı aynı ad yine yineleme', () => {
    const id = cat().addProductVariant('jaluzi', 'Ahşap', '900')!;
    expect(cat().updateProductVariant(id, 'Ahşap', '900', 'mt')).toBe(true);
    expect(cat().productVariants[0].unit).toBe('mt');
    expect(cat().updateProductVariant(id, 'Ahşap', '900')).toBe(true);
    expect(cat().productVariants[0].unit).toBe('mt');
    expect(cat().addProductVariant('jaluzi', 'ahşap', '900', 'adet')).toBeNull();
  });

  it('mt türü: birim fiyat ve birim satırda değişmez; fark kalemi türün birimiyle açılır, m² katmanda miktar boş', () => {
    const wid = jaluziWindow(100, 121);
    expect(layerAt(0).pricing.quantity).toBe(1.21);
    const mt = cat().addProductVariant('jaluzi', 'Metreli', '950', 'mt')!;
    ms().setLayerVariant(wid, layerAt(0).id, mt);
    expect(layerAt(0).pricing).toMatchObject({ variantId: mt, unitPrice: null, quantity: 1.21, quantityManual: false });
    expect(layerAt(0).pricing).not.toHaveProperty('unit');
    expect(layerAt(0).addons).toMatchObject([{ source: 'variant', name: 'Metreli farkı', unit: 'mt', quantity: null, unitPrice: 950 }]);
  });

  it('adet türü: fark kalemi adet, miktar 1; katman miktarı etkilenmez', () => {
    const wid = jaluziWindow(100, 121);
    const adet = cat().addProductVariant('jaluzi', 'Adetli', '300', 'adet')!;
    ms().setLayerVariant(wid, layerAt(0).id, adet);
    expect(layerAt(0).pricing).toMatchObject({ quantity: 1.21 });
    expect(layerAt(0).addons).toMatchObject([{ source: 'variant', unit: 'adet', quantity: 1, unitPrice: 300 }]);
  });

  it('en az m² kuralı katmanda çalışır, m² türün kalemi onu izler; kaldırınca kalem gider', () => {
    cat().setMinMechanicalM2(2);
    const wid = jaluziWindow(100, 121);
    const m2 = cat().addProductVariant('jaluzi', 'Metrekareli', '800')!;
    ms().setLayerVariant(wid, layerAt(0).id, m2);
    expect(layerAt(0).pricing.quantity).toBe(2);
    expect(layerAt(0).addons[0]).toMatchObject({ source: 'variant', unit: 'm2', quantity: 2, unitPrice: 800 });
    ms().setLayerVariant(wid, layerAt(0).id, null);
    expect(layerAt(0).pricing.variantId).toBeNull();
    expect(layerAt(0).addons).toEqual([]);
  });
});

describe('satırda tür: fark kalemi, kayıt fiyatı, kaldırma', () => {
  it('seçim birim fiyata dokunmaz; tutar ayrı ek kalem olur (pizza: 1000 + 500)', () => {
    const wid = jaluziWindow(100, 121);
    const fabric = cat().addFabric({ category: 'mechanical', brand: 'Taç', model: 'Picasso', color: '', unit: 'm2', unitPrice: 1000 }, T0)!;
    ms().setLayerFabric(wid, layerAt(0).id, fabric);
    const variant = cat().addProductVariant('jaluzi', METAL.name, '500')!;
    ms().setLayerVariant(wid, layerAt(0).id, variant);
    expect(layerAt(0).pricing).toMatchObject({ variantId: variant, unitPrice: 1000, quantity: 1.21, quantityManual: false });
    expect(layerAt(0).addons).toMatchObject([{ source: 'variant', name: `${METAL.name} farkı`, unit: 'm2', quantity: 1.21, unitPrice: 500 }]);
    ms().setLayerVariant(wid, layerAt(0).id, null);
    expect(layerAt(0).pricing).toMatchObject({ variantId: null, unitPrice: 1000 });
    expect(layerAt(0).addons).toEqual([]);
  });

  it('tür fiyatı sonradan değişse ya da tür arşivlense kalem bozulmaz (kopya)', () => {
    const wid = jaluziWindow();
    const variant = cat().addProductVariant('jaluzi', METAL.name, METAL.price)!;
    ms().setLayerVariant(wid, layerAt(0).id, variant);
    cat().updateProductVariant(variant, METAL.name, '999');
    expect(layerAt(0).addons[0]).toMatchObject({ unitPrice: 850 });
    cat().archiveProductVariant(variant);
    expect(layerAt(0).pricing.variantId).toBe(variant);
    expect(layerAt(0).addons[0]).toMatchObject({ unitPrice: 850 });
  });

  it('tür tutarı boşsa mevcut (elle yazılmış) fiyat kalır ve kalem açılmaz', () => {
    const wid = jaluziWindow();
    ms().setLayerUnitPrice(wid, layerAt(0).id, 777);
    const free = cat().addProductVariant('jaluzi', 'Fiyatsız', '')!;
    ms().setLayerVariant(wid, layerAt(0).id, free);
    expect(layerAt(0).pricing).toMatchObject({ variantId: free, unitPrice: 777 });
    expect(layerAt(0).addons).toEqual([]);
  });

  it('elle birim fiyat düzeltilebilir; tür kaldırılınca (null) fiyat kalır', () => {
    const wid = jaluziWindow();
    const variant = cat().addProductVariant('jaluzi', AHSAP.name, '900')!;
    ms().setLayerVariant(wid, layerAt(0).id, variant);
    ms().setLayerUnitPrice(wid, layerAt(0).id, 880);
    expect(layerAt(0).pricing).toMatchObject({ variantId: variant, unitPrice: 880 });
    ms().setLayerVariant(wid, layerAt(0).id, null);
    expect(layerAt(0).pricing).toMatchObject({ variantId: null, unitPrice: 880 });
  });

  it('tür seçiliyken katalog kaydı seçmek fiyatı yazar (tür fiyatı yerine geçmez), tür kalır', () => {
    const wid = jaluziWindow();
    const variant = cat().addProductVariant('jaluzi', AHSAP.name, '900')!;
    const fabric = cat().addFabric({ category: 'mechanical', brand: 'Taç', model: 'Picasso', color: '', unit: 'm2', unitPrice: 555 }, T0)!;
    ms().setLayerVariant(wid, layerAt(0).id, variant);
    ms().setLayerFabric(wid, layerAt(0).id, fabric);
    expect(layerAt(0).pricing).toMatchObject({ variantId: variant, fabricId: fabric, unitPrice: 555 });
    expect(layerAt(0).addons).toMatchObject([{ source: 'variant', unitPrice: 900 }]);
    expect(cat().fabrics[0].lastUsedAt).not.toBeNull();
    ms().setLayerFabric(wid, layerAt(0).id, null);
    expect(layerAt(0).pricing).toMatchObject({ variantId: variant, fabricId: null, unitPrice: 555 });
  });

  it('tür yokken bugünkü gibi: kayıt fiyatı gelir', () => {
    const wid = jaluziWindow();
    const fabric = cat().addFabric({ category: 'mechanical', brand: 'Taç', model: 'Picasso', color: '', unit: 'm2', unitPrice: 555 }, T0)!;
    ms().setLayerFabric(wid, layerAt(0).id, fabric);
    expect(layerAt(0).pricing).toMatchObject({ variantId: null, fabricId: fabric, unitPrice: 555 });
  });

  it('önce kayıt (fiyat 555), sonra tür: birim fiyat 555 kalır, tür farkı kalemde', () => {
    const wid = jaluziWindow();
    const fabric = cat().addFabric({ category: 'mechanical', brand: 'Taç', model: 'Picasso', color: '', unit: 'm2', unitPrice: 555 }, T0)!;
    const variant = cat().addProductVariant('jaluzi', AHSAP.name, '900')!;
    ms().setLayerFabric(wid, layerAt(0).id, fabric);
    ms().setLayerVariant(wid, layerAt(0).id, variant);
    expect(layerAt(0).pricing).toMatchObject({ variantId: variant, fabricId: fabric, unitPrice: 555 });
    expect(layerAt(0).addons[0]).toMatchObject({ source: 'variant', unitPrice: 900 });
  });

  it('adet birimli kayıttan sonra tür: katmanın adet birimi ve miktarı değişmez', () => {
    const wid = jaluziWindow(100, 121);
    const adet = cat().addFabric({ category: 'mechanical', brand: 'X', model: 'Adetli', color: '', unit: 'adet', unitPrice: 50 }, T0)!;
    ms().setLayerFabric(wid, layerAt(0).id, adet);
    ms().setLayerQuantity(wid, layerAt(0).id, 3);
    const variant = cat().addProductVariant('jaluzi', METAL.name, METAL.price)!;
    ms().setLayerVariant(wid, layerAt(0).id, variant);
    expect(layerAt(0).pricing).toMatchObject({ variantId: variant, unit: 'adet', quantity: 3, unitPrice: 50 });
    expect(layerAt(0).addons[0]).toMatchObject({ unit: 'm2', quantity: null });
  });

  it('arşivli, yok olan ya da ürün tipine uymayan tür yok sayılır; ikinci aynı seçim geçmişe girmez', () => {
    const wid = jaluziWindow();
    const archived = cat().addProductVariant('jaluzi', 'Eski', '100')!;
    cat().archiveProductVariant(archived);
    ms().setLayerVariant(wid, layerAt(0).id, archived);
    ms().setLayerVariant(wid, layerAt(0).id, 'yok');
    expect(layerAt(0).pricing.variantId).toBeNull();

    // Başka tipte (stor) tür yok: model açık ama tür sadece jaluzide uygulanır.
    ms().addMechanical(wid, 'stor');
    const variant = cat().addProductVariant('jaluzi', METAL.name, METAL.price)!;
    ms().setLayerVariant(wid, layerAt(1).id, variant);
    expect(layerAt(1).pricing.variantId).toBeNull();

    ms().setLayerVariant(wid, layerAt(0).id, variant);
    const before = ms().orders;
    ms().setLayerVariant(wid, layerAt(0).id, variant);
    expect(ms().orders).toBe(before);
  });

  it('minimum kuralı türlü satıra da uygulanır (jaluzi, V1)', () => {
    cat().setMinMechanicalM2(1);
    const wid = jaluziWindow(100, 58);
    const variant = cat().addProductVariant('jaluzi', METAL.name, METAL.price)!;
    ms().setLayerVariant(wid, layerAt(0).id, variant);
    expect(layerAt(0).pricing.quantity).toBe(1);
    // Ayar sonradan kalkınca satırın miktarı sessizce değişmez (F4).
    cat().setMinMechanicalM2(null);
    expect(layerAt(0).pricing.quantity).toBe(1);
  });
});

describe('görünüm: kumaş sütunu', () => {
  const variants: ProductVariant[] = [{ id: 'v1', productType: 'jaluzi', sortIndex: 0, name: 'Ahşap 25 mm', unit: 'm2', unitPrice: 900, optionKey: null, archivedAt: '2026-11-01T00:00:00.000Z' }];
  const fabrics = [
    { id: 'f1', category: 'mechanical' as const, brand: 'Taç', brandId: null, model: 'Picasso', color: 'Beyaz', unit: 'm2' as const, unitPrice: 555, priceUpdatedAt: null, lastUsedAt: null, createdAt: T0, archivedAt: null },
  ];

  function jaluziLayer(pricing: Partial<ProductLayer['pricing']>): ProductLayer {
    ms().addWindow(BOX);
    const w = win();
    ms().addMechanical(w.id, 'jaluzi');
    const base = layerAt(0);
    return { ...base, pricing: { ...base.pricing, quantity: 2, unitPrice: 900, ...pricing } } as ProductLayer;
  }

  it('layerFabricLines: ad hep kayıt, tür varsa altında türün adı; kayıt yoksa ad null; arşivli tür okunur', () => {
    expect(layerFabricLines({ fabricId: 'f1', variantId: 'v1' }, fabrics, variants)).toEqual({ name: 'Taç – Picasso – Beyaz', sub: 'Ahşap 25 mm' });
    expect(layerFabricLines({ fabricId: null, variantId: 'v1' }, fabrics, variants)).toEqual({ name: null, sub: 'Ahşap 25 mm' });
    expect(layerFabricLines({ fabricId: 'f1', variantId: null }, fabrics, variants)).toEqual({ name: 'Taç – Picasso – Beyaz', sub: null });
    expect(layerFabricLines({ fabricId: null, variantId: null }, fabrics, variants)).toEqual({ name: null, sub: null });
    // Bilinmeyen tür kimliği sessizce kayıt adına düşer (eski yedek / tür yok).
    expect(layerFabricLines({ fabricId: 'f1', variantId: 'yok' }, fabrics, variants)).toEqual({ name: 'Taç – Picasso – Beyaz', sub: null });
  });

  it('sipariş özeti satırı ve panel satırı', () => {
    const layer = jaluziLayer({ fabricId: 'f1', variantId: 'v1' });
    const row = summaryRow(layer, 'Jaluzi 1', fabrics, [], variants);
    expect(row).toMatchObject({ fabricName: 'Taç – Picasso – Beyaz', fabricSub: 'Ahşap 25 mm', unitPrice: 900 });
    expect(pricingRowModel(layer, fabrics, [], variants).fabricName).toBe('Taç – Picasso – Beyaz');
    // Tür yoksa bugünkü satır.
    const plain = summaryRow(jaluziLayer({ fabricId: 'f1', variantId: null }), 'Jaluzi 1', fabrics, [], variants);
    expect(plain).toMatchObject({ fabricName: 'Taç – Picasso – Beyaz', fabricSub: null });
  });

  it('teklif ve föy: kumaş kayıt adı, altında tür adı; dahil olmayan satır da', () => {
    const layer = jaluziLayer({ fabricId: 'f1', variantId: 'v1' });
    const order = ms().orders[0];
    const room = order.rooms[0];
    const withLayer = { ...order, rooms: [{ ...room, windows: [{ ...room.windows[0], productLayers: [layer, { ...layer, id: 'l-out', included: false }] }] }] };
    const input = { order: withLayer, customer: { name: 'Ayşe', address: null, phone: null }, shop: defaultShopSettings(), fabrics, pleatTypes: [], variants };
    const quote = buildOrderDocument(input, 'quote') as QuoteDocument;
    const lines: DocLine[] = quote.rooms[0].windows[0].lines;
    expect(lines[0]).toMatchObject({ fabric: 'Taç – Picasso – Beyaz', fabricSub: 'Ahşap 25 mm' });
    expect(quote.informational?.[0]).toMatchObject({ fabric: 'Taç – Picasso – Beyaz', fabricSub: 'Ahşap 25 mm' });
    const production = buildOrderDocument(input, 'production');
    expect(production.rooms[0].windows[0].lines[0]).toMatchObject({ fabric: 'Taç – Picasso – Beyaz', fabricSub: 'Ahşap 25 mm' });
    // Özet ekranı satırları (arşivli türle)
    expect(orderSummaryRows(withLayer, fabrics, [], variants)[0].rows[0]).toMatchObject({ fabricName: 'Taç – Picasso – Beyaz', fabricSub: 'Ahşap 25 mm' });
    expect(orderSummaryNotIncluded(withLayer, fabrics, [], variants)[0]).toMatchObject({ fabricName: 'Taç – Picasso – Beyaz' });
  });
});
