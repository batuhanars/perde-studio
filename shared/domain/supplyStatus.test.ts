import type { Order } from './order';
import { createGuneslik, createTul } from './product';
import {
  notInShopDetail,
  notInShopSummary,
  orderSupplyCounts,
  SUPPLY_STATUSES,
  supplyStatusLabel,
  type SupplyStatus,
} from './supplyStatus';
import type { LayerAddon, ProductLayer } from './types';

const addon = (id: string, supplyStatus: SupplyStatus): LayerAddon => ({ id, name: 'Motor', unit: 'adet', quantity: 1, unitPrice: null, source: 'manual', supplyStatus, supplyOrderedAt: null });

const orderOf = (layers: ProductLayer[], items: Order['items'] = []): Pick<Order, 'rooms' | 'items'> => ({
  rooms: [{ id: 'r', sortIndex: 0, name: 'Salon', windows: [{ id: 'w', sortIndex: 0, widthSegments: [], leftHeight: null, rightHeight: null, productLayers: layers, canvasPosition: { x: 0, y: 0 }, note: null }] }],
  items,
});

describe('supplyStatus', () => {
  it('dört sabit durum, sıralı, metinler Türkçe', () => {
    expect(SUPPLY_STATUSES).toEqual(['not_ordered', 'ordered', 'in_production', 'in_shop']);
    expect(SUPPLY_STATUSES.map(supplyStatusLabel)).toEqual(['Sipariş edilmedi', 'Sipariş verildi', 'İmalatta', 'Mağazada']);
  });

  it('yeni doğan katman not_ordered', () => {
    expect(createTul().supplyStatus).toBe('not_ordered');
    expect(createGuneslik().supplyStatus).toBe('not_ordered');
  });
});

describe('orderSupplyCounts', () => {
  it('katman, ek kalem, aksesuar ve hediye sayılır', () => {
    const tul: ProductLayer = { ...createTul(), supplyStatus: 'in_shop', supplyOrderedAt: null, addons: [addon('a1', 'ordered'), addon('a2', 'not_ordered')] };
    const gun: ProductLayer = { ...createGuneslik(), supplyStatus: 'in_production', supplyOrderedAt: null };
    const counts = orderSupplyCounts(
      orderOf([tul, gun], [
        { id: 'i1', name: 'Korniş', quantity: 1, unit: 'mt', unitPrice: 100, supplyStatus: 'not_ordered', supplyOrderedAt: null },
        { id: 'i2', name: 'Halka', quantity: 10, unit: 'adet', unitPrice: 0, supplyStatus: 'in_shop', supplyOrderedAt: null }, // hediye
      ]),
    );
    expect(counts).toEqual({ not_ordered: 2, ordered: 1, in_production: 1, in_shop: 2, total: 6 });
  });

  it('dahil olmayan katman ve onun ek kalemi sayılmaz', () => {
    const out: ProductLayer = { ...createTul(), included: false, addons: [addon('a1', 'not_ordered')] };
    const inn: ProductLayer = { ...createGuneslik(), addons: [addon('a2', 'ordered')] };
    expect(orderSupplyCounts(orderOf([out, inn]))).toEqual({ not_ordered: 1, ordered: 1, in_production: 0, in_shop: 0, total: 2 });
  });

  it('boş sipariş: hepsi sıfır', () => {
    expect(orderSupplyCounts(orderOf([]))).toEqual({ not_ordered: 0, ordered: 0, in_production: 0, in_shop: 0, total: 0 });
  });
});

describe('mağazada olmayan metni', () => {
  it('şerit: N ürün henüz mağazada değil / Tüm ürünler mağazada', () => {
    expect(notInShopSummary({ not_ordered: 2, ordered: 1, in_production: 1, in_shop: 3, total: 7 })).toBe('4 ürün henüz mağazada değil');
    expect(notInShopSummary({ not_ordered: 0, ordered: 0, in_production: 0, in_shop: 3, total: 3 })).toBe('Tüm ürünler mağazada');
  });

  it('bildirim gövdesi: sıfır olan parça yazılmaz', () => {
    expect(notInShopDetail({ not_ordered: 2, ordered: 1, in_production: 1, in_shop: 3, total: 7 })).toBe('4 ürün henüz mağazada değil: 2 sipariş edilmedi, 1 sipariş verildi, 1 imalatta');
    expect(notInShopDetail({ not_ordered: 0, ordered: 0, in_production: 2, in_shop: 1, total: 3 })).toBe('2 ürün henüz mağazada değil: 2 imalatta');
    expect(notInShopDetail({ not_ordered: 3, ordered: 0, in_production: 0, in_shop: 0, total: 3 })).toBe('3 ürün henüz mağazada değil: 3 sipariş edilmedi');
    expect(notInShopDetail({ not_ordered: 0, ordered: 0, in_production: 0, in_shop: 4, total: 4 })).toBe('Tüm ürünler mağazada');
  });
});
