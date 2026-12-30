import { renderSupplierSheetHtml } from '../documents/renderSupplierSheetHtml';
import type { Brand } from './brand';
import type { Fabric, ShopSettings } from './catalog';
import type { Order } from './order';
import { withLayersOrdered } from './orderMoney';
import { buildSupplierSheet, brandGroupLabel, isBrandGroupAllSent, noProductWarning, supplierBrandGroups } from './supplierSheet';
import type { SupplyStatus } from './supplyStatus';
import type { ProductLayer, Room, Window } from './types';

const shop: ShopSettings = { fabricAllowanceCm: 20, shopName: 'Yıldırım Perde', shopAddress: 'Bursa', shopPhone: '0224', shopLogo: null, shopTaxOffice: null, shopTaxNumber: null, minPliseM2: null, minMechanicalM2: null, quantityRoundStep: null, ribbonSpacingCm: null, deliveryReminderDays: null };

function brand(id: string, name: string, extra: Partial<Brand> = {}): Brand {
  return { id, name, supplierName: null, phone: null, email: null, address: null, note: null, createdAt: '2026-01-01T00:00:00.000Z', archivedAt: null, ...extra };
}
function fabric(id: string, brandName: string, model: string, brandId: string | null): Fabric {
  return { id, category: 'fabric', brand: brandName, brandId, model, color: 'Gold', unit: 'mt', unitPrice: 670, priceUpdatedAt: null, lastUsedAt: null, createdAt: '2026-01-01T00:00:00.000Z', archivedAt: null };
}

const brands = [brand('b1', 'D8', { supplierName: 'D8 Tekstil A.Ş.', phone: '0212 111', address: 'İstanbul' }), brand('b2', 'Taç')];
const fabrics = [fabric('f1', 'D8', 'Linen', 'b1'), fabric('f2', 'Taç', 'Soft', null), fabric('f3', 'D8', 'Velvet', 'b1')];

function tul(id: string, fabricId: string | null, status: SupplyStatus = 'not_ordered', included = true): ProductLayer {
  return {
    id, type: 'tul', included, supplyStatus: status, supplyOrderedAt: null, addons: [], options: { color: null, gather: null }, width: 200, height: 250,
    pricing: { fabricId, variantId: null, pleatTypeId: null, quantity: 5, quantityManual: false, unitPrice: 670 },
    note: 'Dikkat',
  } as ProductLayer;
}
function win(id: string, sortIndex: number, layers: ProductLayer[]): Window {
  return { id, sortIndex, widthSegments: [], leftHeight: 250, rightHeight: null, productLayers: layers, canvasPosition: { x: 0, y: 0 }, note: null };
}
function build(rooms: Room[]): Order {
  return {
    id: 'o1', customerId: 'c1', number: 142, status: 'measuring', orderDate: '2026-10-01T10:00:00.000Z', deliveryDate: null, modelNo: null,
    note: 'GIZLI NOT', archivedAt: null, discount: null, discountPercent: null, discountDivisor: null, discountIncludesItems: false, paymentTerms: null,
    deposit: null, depositMethod: null, payments: [], lockedAt: '2026-10-12T10:00:00.000Z', cancelledAt: null, installationOn: null, installationTime: null, completedAt: null, completionKind: null, onHoldAt: null, onHoldNote: null, depositOn: null, contract: null, items: [], rooms,
  } as Order;
}
const order = build([
  { id: 'r1', sortIndex: 0, name: 'Salon', windows: [win('w1', 0, [tul('l1', 'f1'), tul('l2', 'f3', 'ordered'), tul('l3', 'f2')]), win('w2', 1, [tul('l4', null), tul('l5', 'f1', 'in_shop')])] },
  { id: 'r2', sortIndex: 1, name: 'Mutfak', windows: [win('w3', 0, [tul('l6', 'f1', 'not_ordered', false)])] },
]);

describe('supplierBrandGroups', () => {
  const summary = supplierBrandGroups(order, fabrics, brands, []);

  it('satırları marka kaydına göre böler; markası katalog kaydından (brandId, yoksa marka metni) gelir', () => {
    expect(summary.groups.map((group) => [group.name, group.rows.length])).toEqual([['D8', 3], ['Taç', 1]]);
    expect(summary.groups[1].brand?.id).toBe('b2'); // f2'nin brandId'si null: metinle eşlendi
  });

  it('ürünü seçilmemiş satır hiçbir markaya girmez, yalnız sayılır; dahil olmayan sayılmaz', () => {
    expect(summary.noProductCount).toBe(1);
    expect(noProductWarning(1)).toBe('1 satırın ürünü seçilmedi, föye girmez');
    expect(noProductWarning(0)).toBeNull();
    expect(summary.groups.flatMap((group) => group.rows.map((row) => row.layerId))).not.toContain('l6');
  });

  it('varsayılan sayı not_ordered satırlardır; etiket ve hepsi gönderildi', () => {
    const d8 = summary.groups[0];
    expect(d8.notOrderedCount).toBe(1);
    expect(brandGroupLabel(d8)).toBe('D8 · 3 ürün (1 sipariş edilmedi)');
    const allSent = supplierBrandGroups(build([{ id: 'r', sortIndex: 0, name: 'A', windows: [win('w', 0, [tul('x', 'f1', 'ordered')])] }]), fabrics, brands, []).groups[0];
    expect(isBrandGroupAllSent(allSent)).toBe(true);
    expect(brandGroupLabel(allSent)).toBe('D8 · 1 ürün');
  });

  it('çok pencereli odada yer "Oda · Pencere N" yazar', () => {
    expect(summary.groups[0].rows.map((row) => row.place)).toEqual(['Salon · Pencere 1', 'Salon · Pencere 1', 'Salon · Pencere 2']);
  });
});

describe('buildSupplierSheet', () => {
  const d8 = supplierBrandGroups(order, fabrics, brands, []).groups[0];
  const base = { order, customerName: 'Ayşe Yılmaz', group: d8, shop, at: '2026-12-22T09:00:00.000Z' };

  it('"daha önce gönderilenler" kapalıyken yalnız not_ordered, açıkken markanın hepsi', () => {
    expect(buildSupplierSheet({ ...base, includeSent: false }).rows.map((row) => row.layerId)).toEqual(['l1']);
    expect(buildSupplierSheet({ ...base, includeSent: true }).rows.map((row) => row.layerId)).toEqual(['l1', 'l2', 'l5']);
  });

  it('başlık: tedarikçi, firmamız, Sipariş #N · müşteri adı · tarih, dosya adı; satır yoksa boş', () => {
    const sheet = buildSupplierSheet({ ...base, includeSent: false });
    expect(sheet.supplier).toEqual({ brandName: 'D8', supplierName: 'D8 Tekstil A.Ş.', phone: '0212 111', address: 'İstanbul' });
    expect(sheet.shop.name).toBe('Yıldırım Perde');
    expect(sheet.orderLine).toBe('Sipariş #142 · Ayşe Yılmaz · 22.12.2026');
    expect(buildSupplierSheet({ ...base, customerName: null, includeSent: false }).orderLine).toBe('Sipariş #142 · 22.12.2026');
    expect(sheet.fileName).toBe('siparis-foyu-d8-142.pdf'); // müşteri adı dosya adına girmez
    expect(sheet.empty).toBe(false);
    const none = buildSupplierSheet({ ...base, group: { ...d8, rows: [] }, includeSent: false });
    expect(none.empty).toBe(true);
  });

  it('modelde fiyat, müşteri telefonu ve adresi yok; satırda ölçü, miktar ve not var', () => {
    const sheet = buildSupplierSheet({ ...base, includeSent: true });
    const keys = JSON.stringify(Object.keys(sheet)) + JSON.stringify(Object.keys(sheet.rows[0]));
    expect(keys).not.toMatch(/customer|price|total|unitPrice/i);
    expect(sheet.rows[0]).toMatchObject({ model: 'Linen', color: 'Gold', size: '200 × 250', quantity: '5,00 mt', note: 'Dikkat' });
  });

  it('Toplama detaya yazılmaz, öteki seçenekler yazılır (BO)', () => {
    const gathered = { ...tul('g1', 'f1'), options: { color: null, gather: 'both' } } as ProductLayer;
    const fon = { ...tul('g2', 'f1'), type: 'fon', side: 'left', segmentId: null, options: { color: null, gather: true, border: 'left', fringe: null, pompom: null } } as unknown as ProductLayer;
    const rows = supplierBrandGroups(build([{ id: 'r', sortIndex: 0, name: 'A', windows: [win('w', 0, [gathered, fon])] }]), fabrics, brands, []).groups[0].rows;
    expect(rows.map((row) => row.details)).toEqual([null, 'Bordür Sol']);
  });
});

describe('renderSupplierSheetHtml', () => {
  const d8 = supplierBrandGroups(order, fabrics, brands, []).groups[0];
  const html = renderSupplierSheetHtml(buildSupplierSheet({ order, customerName: 'Ayşe <Yılmaz>', group: d8, shop, includeSent: true, at: '2026-12-22T09:00:00.000Z' }), '');

  it('fiyat (TL) ve sipariş notu basılmaz; müşteri adı (kaçışlı), tedarikçi ve firma bilgisi basılır', () => {
    expect(html).not.toContain('TL');
    expect(html).not.toContain('GIZLI NOT');
    expect(html).toContain('D8 Tekstil A.Ş.');
    expect(html).toContain('Yıldırım Perde');
    expect(html).toContain('Sipariş Föyü');
    expect(html).toContain('Sipariş #142 · Ayşe &lt;Yılmaz&gt; · 22.12.2026');
  });

  it('tek işli föyün HTML\'i stil dahil anlık görüntüsü (SG)', () => {
    expect(html).toMatchSnapshot();
  });

  it('görünüm anlık görüntüsü', () => {
    expect(html.replace(/<style>[\s\S]*?<\/style>/, '<style>…</style>')).toMatchSnapshot();
  });
});

describe('withLayersOrdered (Evet, sipariş verildi)', () => {
  it('yalnız not_ordered katmanlar ordered olur; ileri durumlara ve listede olmayana dokunulmaz', () => {
    const next = withLayersOrdered(order, ['l1', 'l2', 'l5']);
    const status = (id: string) => next.rooms.flatMap((r) => r.windows.flatMap((w) => w.productLayers)).find((l) => l.id === id)?.supplyStatus;
    expect(status('l1')).toBe('ordered');
    expect(status('l2')).toBe('ordered');
    expect(status('l5')).toBe('in_shop');
    expect(status('l3')).toBe('not_ordered');
  });

  it('değişen yoksa aynı nesne döner', () => {
    expect(withLayersOrdered(order, ['l2', 'l5'])).toBe(order);
  });
});
