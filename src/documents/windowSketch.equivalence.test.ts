import * as fs from 'fs';
import * as path from 'path';
import type { PleatType, ShopSettings } from '../domain/catalog';
import { buildOrderDocument, type OrderDocumentInput } from '../domain/document';
import type { Order } from '../domain/order';
import { createMechanical, createRustik, createTul } from '../domain/product';
import type { ProductLayer, WidthSegment, Window } from '../domain/types';
import { windowSketchSvg } from './windowSketch';

/**
 * Teslim C1 eşdeğerlik: `WindowSketch` modeli değişti, PDF çıktısı değişmemeli.
 * Altın dosya refactor ÖNCESİ kodla üretildi (`UPDATE_GOLDEN=1`); aynı sipariş
 * için teklif ve föydeki bütün pencere SVG dizgeleri birebir aynı olmalı.
 */

const GOLDEN = path.join(__dirname, '__golden__', 'windowSketch.golden.json');

const seg = (id: string, sortIndex: number, kind: 'wall' | 'glass', width: number | null): WidthSegment => ({
  id,
  sortIndex,
  kind,
  width,
  note: null,
});

function win(id: string, sortIndex: number, layers: ProductLayer[], segments: WidthSegment[]): Window {
  return {
    id,
    sortIndex,
    widthSegments: segments,
    leftHeight: 250,
    rightHeight: null,
    productLayers: layers,
    canvasPosition: { x: 0, y: 0 },
    note: null,
  };
}

const mech = (type: 'stor' | 'jaluzi' | 'plise', segmentId: string | null, included = true): ProductLayer =>
  ({ ...createMechanical(type, segmentId), included }) as ProductLayer;
const tul = (): ProductLayer => createTul();
const fon = (side: 'left' | 'right'): ProductLayer =>
  ({ id: `fon-${side}`, type: 'fon', included: true, side, width: 80, height: null, pricing: createTul().pricing, note: null }) as ProductLayer;

const threeParts = [seg('a', 0, 'wall', 96), seg('b', 1, 'glass', 180), seg('c', 2, 'wall', 93)];
const twoGlass = [seg('g1', 0, 'glass', 100), seg('g2', 1, 'glass', 100)];

const windows: Window[] = [
  win('w1', 0, [tul(), mech('stor', 'b'), mech('plise', 'b'), fon('left')], threeParts),
  win('w2', 1, [mech('stor', 'g1'), mech('jaluzi', 'g2'), mech('stor', 'g2', false)], twoGlass),
  win('w3', 2, [mech('jaluzi', null), mech('stor', null, false), tul()], []),
  win('w4', 3, [mech('stor', 'a'), mech('plise', 'zzz'), createRustik(), fon('right')], threeParts),
  win('w5', 4, [mech('stor', 'b', false), tul()], threeParts),
  win('w6', 5, [mech('stor', null), mech('plise', null)], [seg('x', 0, 'glass', null)]),
];

const pleatTypes: PleatType[] = [];
const shop: ShopSettings = { fabricAllowanceCm: 20, shopName: 'Test', shopAddress: null, shopPhone: null, shopLogo: null };

function input(): OrderDocumentInput {
  const order: Order = {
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
    deposit: null,
    lockedAt: '2026-10-12T10:00:00.000Z',
    contract: null,
    items: [],
    rooms: [{ id: 'r1', sortIndex: 0, name: 'Salon', windows }],
  };
  return { order, customer: null, shop, fabrics: [], pleatTypes };
}

function svgs(): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const kind of ['quote', 'production'] as const) {
    const doc = buildOrderDocument(input(), kind);
    out[kind] = doc.rooms.flatMap((room) => room.windows.map((w) => windowSketchSvg(w.sketch)));
  }
  return out;
}

describe('windowSketchSvg eşdeğerliği (Teslim C1)', () => {
  it('teklif ve föy SVG dizgeleri refactor öncesiyle aynı', () => {
    const actual = svgs();
    if (process.env.UPDATE_GOLDEN === '1') {
      fs.writeFileSync(GOLDEN, JSON.stringify(actual, null, 1));
    }
    const golden = JSON.parse(fs.readFileSync(GOLDEN, 'utf8')) as Record<string, string[]>;
    expect(actual).toEqual(golden);
    expect(actual.quote.length).toBeGreaterThanOrEqual(5);
  });
});
