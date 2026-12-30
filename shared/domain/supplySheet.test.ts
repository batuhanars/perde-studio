import { renderSupplierSheetHtml } from '../documents/renderSupplierSheetHtml';
import type { Brand } from './brand';
import type { Fabric, ShopSettings } from './catalog';
import type { Order } from './order';
import {
  buildSupplySheet,
  planSupplySheetMarks,
  supplySheetBlockedReason,
  supplySheetExcludedMessage,
  supplySheetSelection,
} from './supplySheet';
import type { SupplyStatus } from './supplyStatus';
import { supplyTracking } from './supplyTracking';
import type { LayerAddon, ProductLayer, Window } from './types';

// SG1: Ürün Takibi'nden çok işli Sipariş Föyü.

const shop = { shopName: 'Yıldırım Perde', shopAddress: 'Bursa', shopPhone: '0224', shopLogo: null } as ShopSettings;
const d8: Brand = { id: 'b1', name: 'D8', supplierName: 'D8 Tekstil', phone: '0212', email: null, address: null, note: null, createdAt: '2026-01-01T00:00:00.000Z', archivedAt: null };
const fabric = (id: string, brand: string, brandId: string | null): Fabric =>
  ({ id, category: 'fabric', brand, brandId, model: `Model ${id}`, color: 'Gold', unit: 'mt', unitPrice: 670, priceUpdatedAt: null, lastUsedAt: null, createdAt: '2026-01-01T00:00:00.000Z', archivedAt: null });
const fabrics = [fabric('f1', 'D8', 'b1'), fabric('f2', 'Kayıtsız', null)];

const addon = (id: string, source: LayerAddon['source'], status: SupplyStatus = 'not_ordered'): LayerAddon =>
  ({ id, name: `Ek ${id}`, unit: 'adet', quantity: 1, unitPrice: 5, source, supplyStatus: status, supplyOrderedAt: null }) as LayerAddon;

function tul(id: string, fabricId: string | null, status: SupplyStatus = 'not_ordered', addons: LayerAddon[] = []): ProductLayer {
  return {
    id, type: 'tul', included: true, supplyStatus: status, supplyOrderedAt: null, addons, options: { color: null, gather: null }, width: 200, height: 250,
    pricing: { fabricId, variantId: null, pleatTypeId: null, quantity: 5, quantityManual: false, unitPrice: 670 }, note: null,
  } as ProductLayer;
}

function order(id: string, number: number, locked: boolean, layers: ProductLayer[]): Order {
  const win: Window = { id: `w-${id}`, sortIndex: 0, widthSegments: [], leftHeight: 250, rightHeight: null, productLayers: layers, canvasPosition: { x: 0, y: 0 }, note: null };
  return {
    id, customerId: 'c1', number, status: 'measuring', orderDate: '2026-10-01T10:00:00.000Z', deliveryDate: null, modelNo: null, note: null, archivedAt: null,
    discount: null, discountPercent: null, discountDivisor: null, discountIncludesItems: false, paymentTerms: null, deposit: null, depositMethod: null, payments: [],
    lockedAt: locked ? '2026-10-12T10:00:00.000Z' : null, cancelledAt: null, installationOn: null, installationTime: null, completedAt: null, completionKind: null, onHoldAt: null, onHoldNote: null, depositOn: null, contract: null, items: [], rooms: [{ id: `r-${id}`, sortIndex: 0, name: 'Salon', windows: [win] }],
  } as Order;
}

const orders = [
  order('o9', 9, true, [tul('a', 'f1', 'not_ordered', [addon('v', 'variant'), addon('m', 'manual')]), tul('b', 'f1', 'ordered'), tul('n', null)]),
  order('o2', 2, true, [tul('c', 'f1'), tul('d', 'f2'), tul('e', 'f1', 'in_shop')]),
  order('o5', 5, false, [tul('x', 'f1'), tul('y', 'f1', 'ordered')]),
];

const tracking = (includeOpenUnordered = false) =>
  supplyTracking({
    orders, customers: [{ id: 'c1', name: 'GIZLI MUSTERI', archivedAt: null }], fabrics, pleatTypes: [], variants: [], brands: [d8],
    reminderDays: null, today: '2026-12-23', includeOpenUnordered,
  });
const group = (key: string, includeOpen = false) => tracking(includeOpen).groups.find((candidate) => candidate.key === key)!;
const ids = (selection: { layers: { layerId: string }[] }) => selection.layers.map((layer) => layer.layerId).sort();
const build = (layers: { orderId: string; layerId: string }[], name = 'D8', brand: Brand | null = d8) =>
  buildSupplySheet({ orders, customers: [{ id: 'c1', name: 'Ayşe Yılmaz' }], group: { name, brand }, layers, fabrics, pleatTypes: [], variants: [], shop, at: '2026-12-23T09:00:00.000Z' });

describe('supplySheetSelection', () => {
  it('seçim yoksa görünen not_ordered satırlar, yalnız tamamlanmış işlerden', () => {
    const selection = supplySheetSelection(group('b1', true), new Set(), orders);
    expect(ids(selection)).toEqual(['a', 'c']);
    expect(selection.excludedOpen).toBe(0);
  });

  it('seçim varsa onlar: ileri durumdaki girer, açık işinki girmez ve sayılır', () => {
    const selection = supplySheetSelection(group('b1', true), new Set(['b', 'x', 'y']), orders);
    expect(ids(selection)).toEqual(['b']);
    expect(selection.excludedOpen).toBe(2);
    expect(supplySheetExcludedMessage(2)).toBe('2 ürün föye girmedi: siparişi onaylanmamış');
    expect(supplySheetExcludedMessage(0)).toBeNull();
  });

  it('yalnız açık iş seçiliyse föy boş', () => {
    expect(supplySheetSelection(group('b1'), new Set(['y']), orders).layers).toEqual([]);
  });

  it('ürünsüz ve ek parça gruplarından föy çıkmaz', () => {
    expect(supplySheetSelection(group('no_product'), new Set(['n']), orders).layers).toEqual([]);
    expect(supplySheetSelection(group('extra'), new Set(['m']), orders).layers).toEqual([]);
  });
});

describe('supplySheetBlockedReason', () => {
  const reason = (selected: string[], includeOpen = false, only?: SupplyStatus) => {
    const card = group('b1', includeOpen);
    const rows = only === undefined ? card.rows : card.rows.filter((row) => row.status === only);
    return supplySheetBlockedReason({ ...card, rows }, new Set(selected), orders);
  };

  it('föye girecek satır varsa neden yok', () => {
    expect(reason([])).toBeNull();
    expect(reason(['b'])).toBeNull();
  });

  it('seçim var ama hepsi açık işten', () => {
    expect(reason(['y'])).toBe('Seçilen ürünlerin siparişi onaylanmamış');
  });

  it('seçim yok, bekleyen de yok', () => {
    expect(reason([], false, 'ordered')).toBe('Hepsinin siparişi verilmiş. Yeniden göndermek için ürün seçin.');
  });

  it('seçim yok, bekleyenlerin hepsi açık işte', () => {
    const card = group('b1', true);
    expect(supplySheetBlockedReason({ ...card, rows: card.rows.filter((row) => row.key === 'x') }, new Set(), orders)).toBe(
      'Bekleyen ürünlerin siparişi onaylanmamış'
    );
  });

  it('marka olmayan grupta düğme de neden de yok', () => {
    expect(supplySheetBlockedReason(group('extra'), new Set(['m']), orders)).toBeNull();
  });
});

describe('buildSupplySheet', () => {
  const sheet = () => build(supplySheetSelection(group('b1'), new Set(['a', 'b', 'c']), orders).layers);

  it('iş numarası sırası, iş içinde siparişteki sıra; alt başlık ve dosya adı', () => {
    expect(sheet().rows.map((row) => [row.orderNumber, row.layerId])).toEqual([[2, 'c'], [9, 'a'], [9, 'b']]);
    expect(sheet().orderLine).toBe('23.12.2026 · 2 iş · 3 ürün');
    expect(sheet().fileName).toBe('siparis-foyu-d8-23-12-2026.pdf');
    expect(sheet().supplier.supplierName).toBe('D8 Tekstil');
  });

  it('HTML: "İş" sütununda numara ve müşteri adı; fiyat yok', () => {
    const html = renderSupplierSheetHtml(sheet(), '');
    expect(html).toContain('<span>İş</span>');
    expect(html).toContain('<span class="fabric">#9<span class="opt">Ayşe Yılmaz</span></span>');
    expect(html).not.toContain('670');
    expect(html).not.toContain(' TL');
  });

  it('marka kaydı olmayan marka (text:) adıyla föy verir', () => {
    const unknown = tracking().groups.find((candidate) => candidate.key.startsWith('text:'))!;
    const only = build(supplySheetSelection(unknown, new Set(), orders).layers, unknown.name, unknown.brand);
    expect(only.supplier).toEqual({ brandName: 'Kayıtsız', supplierName: null, phone: null, address: null });
    expect(only.rows.map((row) => row.layerId)).toEqual(['d']);
    expect(only.fileName).toBe('siparis-foyu-kayitsiz-23-12-2026.pdf');
  });
});

describe('planSupplySheetMarks', () => {
  const layers = [{ orderId: 'o9', layerId: 'a' }, { orderId: 'o9', layerId: 'b' }, { orderId: 'o2', layerId: 'e' }];

  it('yalnız not_ordered katman ve tür farkı kalemi; yeniden gönderilen ve mağazadaki geriye gitmez', () => {
    const marked = planSupplySheetMarks(orders, layers).map((mark) => [mark.target.kind, mark.from, mark.to]);
    expect(marked).toEqual([['layer', 'not_ordered', 'ordered'], ['addon', 'not_ordered', 'ordered']]);
  });

  it('arada ileri geçmiş katmana ve ileri geçmiş tür farkı kalemine dokunmaz', () => {
    const later = [order('o9', 9, true, [tul('a', 'f1', 'in_production', [addon('v', 'variant')]), tul('b', 'f1', 'not_ordered', [addon('w', 'variant', 'in_shop')])])];
    expect(planSupplySheetMarks(later, layers).map((mark) => mark.target)).toEqual([{ kind: 'layer', layerId: 'b' }]);
  });
});
