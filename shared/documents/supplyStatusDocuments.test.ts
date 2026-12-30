import type { ShopSettings } from '../domain/catalog';
import { buildContractSnapshot, type OrderContract } from '../domain/contract';
import { buildOrderDocument, type OrderDocumentInput } from '../domain/document';
import type { Order } from '../domain/order';
import { orderMoney, orderSummaryRows, orderWarningText } from '../domain/orderSummary';
import type { Signature } from '../domain/signature';
import { SUPPLY_STATUSES, supplyStatusLabel, type SupplyStatus } from '../domain/supplyStatus';
import type { ProductLayer } from '../domain/types';
import { renderContractHtml } from './renderContractHtml';
import { renderDocumentHtml } from './renderDocumentHtml';

// Teslim Revize AK: ürün durumu teklif, föy, sözleşme ve imzalı PDF'e basılmaz; fiyatı ve eksik sayımı etkilemez.

const shop: ShopSettings = {
  fabricAllowanceCm: null,
  shopName: 'Yıldırım Perde',
  shopAddress: 'Bursa',
  shopPhone: '0224',
  shopLogo: null,
  shopTaxOffice: null,
  shopTaxNumber: null,
  minPliseM2: null,
  minMechanicalM2: null,
  quantityRoundStep: null,
  ribbonSpacingCm: null,
  deliveryReminderDays: null,
};

const SIG: Signature = { width: 1000, height: 400, strokes: [[10, 20, 300, 25.5]] };

function orderWith(status: SupplyStatus): Order {
  const layer: ProductLayer = {
    id: 'l1',
    type: 'tul',
    included: true,
    supplyStatus: status, supplyOrderedAt: null,
    addons: [{ id: 'a1', name: 'Motor', unit: 'adet', quantity: 1, unitPrice: 1200, source: 'manual', supplyStatus: status, supplyOrderedAt: null }],
    options: { color: null, gather: null },
    width: null,
    height: null,
    pricing: { fabricId: null, variantId: null, pleatTypeId: null, quantity: 3, quantityManual: true, unitPrice: 6709 },
    note: null,
  };
  return {
    id: 'o1',
    customerId: 'c1',
    number: 142,
    status: 'measuring',
    orderDate: '2026-10-01T10:00:00.000Z',
    deliveryDate: '2026-11-05',
    modelNo: null,
    note: null,
    archivedAt: null,
    discount: null,
    discountPercent: null,
    discountDivisor: null,
    discountIncludesItems: false,
    paymentTerms: null,
    deposit: null,
    depositMethod: null, payments: [],
    lockedAt: '2026-10-12T10:00:00.000Z',
    cancelledAt: null, installationOn: null, installationTime: null, completedAt: null, completionKind: null, onHoldAt: null, onHoldNote: null, depositOn: null,
    contract: null,
    items: [{ id: 'i1', name: 'Korniş', quantity: 2, unit: 'adet', unitPrice: 8888, supplyStatus: status, supplyOrderedAt: null }],
    rooms: [
      {
        id: 'r1',
        sortIndex: 0,
        name: 'Salon',
        windows: [{ id: 'w1', sortIndex: 0, widthSegments: [], leftHeight: null, rightHeight: null, productLayers: [layer], canvasPosition: { x: 0, y: 0 }, note: null }],
      },
    ],
  };
}

function docInput(order: Order): OrderDocumentInput {
  return { order, customer: { name: 'Kazım', address: null, phone: null }, shop, fabrics: [], pleatTypes: [] };
}

function contractOf(order: Order): OrderContract {
  return {
    snapshot: buildContractSnapshot({ ...docInput(order), clauses: [{ id: 'k0', sortIndex: 0, text: 'Madde', archivedAt: null }] }),
    customerSignature: SIG,
    customerSignedAt: '2026-10-15T10:00:00.000Z',
    sellerSignature: SIG,
    sellerSignedAt: '2026-10-15T10:05:00.000Z',
    customerNationalId: null,
    reopenedAt: null,
  };
}

describe('ürün durumu belgelere girmez', () => {
  const base = orderWith('not_ordered');

  it.each(SUPPLY_STATUSES)('durum %s: teklif, föy, sözleşme ve imzalı sözleşme HTML\'i aynı kalır', (status) => {
    const changed = orderWith(status);
    for (const kind of ['quote', 'production'] as const) {
      expect(renderDocumentHtml(buildOrderDocument(docInput(changed), kind), '')).toBe(renderDocumentHtml(buildOrderDocument(docInput(base), kind), ''));
    }
    expect(renderContractHtml(contractOf(changed), '')).toBe(renderContractHtml(contractOf(base), ''));
    expect(JSON.stringify(contractOf(changed).snapshot)).toBe(JSON.stringify(contractOf(base).snapshot));
  });

  it('belge HTML\'inde durum metni yok', () => {
    const changed = orderWith('in_shop');
    const html = [
      renderDocumentHtml(buildOrderDocument(docInput(changed), 'quote'), ''),
      renderDocumentHtml(buildOrderDocument(docInput(changed), 'production'), ''),
      renderContractHtml(contractOf(changed), ''),
    ].join('\n');
    for (const status of SUPPLY_STATUSES) expect(html).not.toContain(supplyStatusLabel(status));
  });

  it('fiyat ve eksik sayımı durumdan etkilenmez', () => {
    for (const status of SUPPLY_STATUSES) {
      const changed = orderWith(status);
      expect(orderMoney(changed)).toEqual(orderMoney(base));
      expect(orderWarningText(changed)).toBe(orderWarningText(base));
    }
  });
});

describe('özet satırı', () => {
  it('katman ve ek kalem satırı kendi durumunu taşır', () => {
    const order = orderWith('not_ordered');
    const layer = order.rooms[0].windows[0].productLayers[0];
    const changed: Order = {
      ...order,
      rooms: [
        {
          ...order.rooms[0],
          windows: [{ ...order.rooms[0].windows[0], productLayers: [{ ...layer, supplyStatus: 'ordered', supplyOrderedAt: null, addons: [{ ...layer.addons[0], supplyStatus: 'in_shop', supplyOrderedAt: null }] }] }],
        },
      ],
    };
    const rows = orderSummaryRows(changed, [], [], [])[0].rows;
    expect(rows.map((row) => [row.addonId, row.supplyStatus])).toEqual([
      [null, 'ordered'],
      ['a1', 'in_shop'],
    ]);
  });
});
