import { renderDocumentHtml } from '../documents/renderDocumentHtml';
import { defaultShopSettings } from './catalog';
import { buildOrderDocument } from './document';
import type { Order } from './order';
import { orderSummaryRows } from './orderSummary';
import { createRustik, createTul } from './product';
import { roomRustikTally, rustikTallyText } from './rustikTally';
import type { ProductLayer, Room, RustikLayer, Window } from './types';

function rustik(quantity: number | null, extra: Partial<RustikLayer> = {}, unit: 'mt' | 'adet' = 'mt'): RustikLayer {
  const base = createRustik();
  return { ...base, ...extra, pricing: { ...base.pricing, quantity, unit, unitPrice: 100 } };
}

function win(id: string, layers: ProductLayer[]): Window {
  return {
    id,
    sortIndex: 0,
    widthSegments: [{ id: `${id}-s`, sortIndex: 0, kind: 'glass', width: 100, note: null }],
    leftHeight: 250,
    rightHeight: 250,
    productLayers: layers,
    canvasPosition: { x: 0, y: 0 },
    note: null,
  };
}

function room(windows: Window[], name = 'Salon'): Room {
  return { id: `room-${name}`, sortIndex: 0, name, windows };
}

function order(rooms: Room[]): Order {
  return {
    id: 'o1',
    customerId: 'c1',
    number: 1,
    status: 'measuring',
    orderDate: '2026-10-01T10:00:00.000Z',
    deliveryDate: null,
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
    items: [],
    rooms,
  };
}

const tulLayer = (): ProductLayer => createTul();

describe('roomRustikTally', () => {
  it('iki pencereli odada 3 rustik, biri dahil değil: 2 adet, metre toplamı', () => {
    const r = room([
      win('w1', [tulLayer(), rustik(3.2)]),
      win('w2', [rustik(3.2), rustik(9, { included: false })]),
    ]);
    const tally = roomRustikTally(r);
    expect(tally).toEqual({ count: 2, meters: 6.4, missingMeters: 0 });
    expect(rustikTallyText(tally)).toBe('Rustik toplamı: 2 adet · 6,40 mt');
  });

  it('miktarı boş rustik adetle sayılır, metreye girmez, uyarı eklenir', () => {
    const tally = roomRustikTally(room([win('w1', [rustik(3.2), rustik(null)])]));
    expect(tally).toEqual({ count: 2, meters: 3.2, missingMeters: 1 });
    expect(rustikTallyText(tally)).toBe('Rustik toplamı: 2 adet · 3,20 mt · 1 rustiğin metresi yok');
  });

  it('hiçbirinin metresi yoksa metre kısmı yazılmaz', () => {
    const tally = roomRustikTally(room([win('w1', [rustik(null), rustik(null)])]));
    expect(rustikTallyText(tally)).toBe('Rustik toplamı: 2 adet · 2 rustiğin metresi yok');
  });

  it('adet birimli eski kayıt adetle sayılır, metreye girmez, uyarı yok', () => {
    const tally = roomRustikTally(room([win('w1', [rustik(3.2), rustik(2, {}, 'adet'), rustik(null, {}, 'adet')])]));
    expect(tally).toEqual({ count: 3, meters: 3.2, missingMeters: 0 });
    expect(rustikTallyText(roomRustikTally(room([win('w1', [rustik(2, {}, 'adet')])])))).toBe('Rustik toplamı: 1 adet');
  });

  it('rustiksiz ya da yalnız dahil olmayan rustikli oda: sayım yok', () => {
    expect(roomRustikTally(room([win('w1', [tulLayer()])]))).toBeNull();
    expect(roomRustikTally(room([win('w1', [rustik(3, { included: false })])]))).toBeNull();
    expect(rustikTallyText(null)).toBeNull();
  });
});

describe('rustik sayımı: özet ve belgeler', () => {
  const o = order([
    room([win('w1', [tulLayer(), rustik(3.2)]), win('w2', [rustik(3.2)])], 'Salon'),
    room([win('w3', [tulLayer()])], 'Mutfak'),
  ]);
  const input = { order: o, customer: null, shop: defaultShopSettings(), fabrics: [], pleatTypes: [] };

  it('Sipariş Özeti oda grubu metni taşır, rustiksiz oda null', () => {
    const groups = orderSummaryRows(o, [], []);
    expect(groups.map((g) => g.rustikTally)).toEqual(['Rustik toplamı: 2 adet · 6,40 mt', null]);
  });

  it('teklif ve föyde satır yalnız rustikli odada, oda başına bir kez', () => {
    for (const kind of ['quote', 'production'] as const) {
      const doc = buildOrderDocument(input, kind);
      expect(doc.rooms.map((r) => r.rustikTally)).toEqual(['Rustik toplamı: 2 adet · 6,40 mt', null]);
      const html = renderDocumentHtml(doc, '');
      expect(html.match(/Rustik toplamı: 2 adet · 6,40 mt/g)).toHaveLength(1);
    }
  });
});

describe('belgede rustik ölçüsü (I3)', () => {
  function html(width: number | null): string {
    const o = order([room([win('w1', [tulLayer(), rustik(3.2, { width })])])]);
    const input = { order: o, customer: null, shop: defaultShopSettings(), fabrics: [], pleatTypes: [] };
    return renderDocumentHtml(buildOrderDocument(input, 'production'), '');
  }

  it('yalnız uzunluk yazar, "× —" yok', () => {
    const out = html(320);
    expect(out).toContain('320');
    expect(out).not.toContain('320 × —');
  });

  it('uzunluk boşsa "—"', () => {
    const doc = buildOrderDocument(
      { order: order([room([win('w1', [rustik(3.2, { width: null })])])]), customer: null, shop: defaultShopSettings(), fabrics: [], pleatTypes: [] },
      'production'
    );
    const line = doc.rooms[0].windows[0].lines[0];
    expect(line.width).toEqual({ text: '—', missing: false });
    expect(renderDocumentHtml(doc, '')).not.toContain('— × —');
  });
});
