import type { Fabric, PleatType, ShopSettings } from '../domain/catalog';
import { buildOrderDocument, type OrderDocumentInput } from '../domain/document';
import type { Order } from '../domain/order';
import { GIFT_LABEL } from '../domain/orderSummary';
import type { ProductLayer } from '../domain/types';
import { escapeHtml } from './escapeHtml';
import { renderDocumentHtml } from './renderDocumentHtml';

const fabrics: Fabric[] = [
  {
    id: 'f1',
    category: 'fabric',
    brand: 'Taç',
    model: 'Linen',
    color: null,
    unit: 'mt',
    unitPrice: 6709,
    priceUpdatedAt: null,
    lastUsedAt: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    archivedAt: null,
  },
];
const pleatTypes: PleatType[] = [];
const shop: ShopSettings = {
  fabricAllowanceCm: null,
  shopName: 'Yıldırım Perde',
  shopAddress: 'Bursa\nOsmangazi',
  shopPhone: '0224',
  shopLogo: null,
  shopTaxOffice: null,
  shopTaxNumber: null,
  minPliseM2: null,
  minMechanicalM2: null,
  quantityRoundStep: null, ribbonSpacingCm: null, deliveryReminderDays: null,
};

const layer: ProductLayer = {
  id: 'l1',
  type: 'tul', included: true, supplyStatus: 'not_ordered' as const, addons: [], options: { gather: null },
  width: null,
  height: null,
  pricing: { fabricId: 'f1', variantId: null, pleatTypeId: null, quantity: 3, quantityManual: true, unitPrice: 6709 },
  note: null,
};

function input(customerName = 'Kazım'): OrderDocumentInput {
  const order: Order = {
    id: 'o1',
    customerId: 'c1',
    number: 7,
    status: 'measuring',
    orderDate: '2026-10-01T10:00:00.000Z',
    deliveryDate: null,
    modelNo: null,
    note: null,
    archivedAt: null,
    discount: 9876,
    discountPercent: null,
    discountDivisor: null,
    discountIncludesItems: false,
    paymentTerms: null,
    deposit: 4567,
    lockedAt: '2026-10-12T10:00:00.000Z',
    contract: null,
    items: [{ id: 'i1', name: 'Korniş', quantity: 2, unit: 'adet', unitPrice: 8888, supplyStatus: 'not_ordered' }],
    rooms: [
      {
        id: 'r1',
        sortIndex: 0,
        name: 'Salon',
        windows: [
          {
            id: 'w1',
            sortIndex: 0,
            widthSegments: [],
            leftHeight: null,
            rightHeight: null,
            productLayers: [layer],
            canvasPosition: { x: 0, y: 0 },
            note: null,
          },
        ],
      },
    ],
  };
  return { order, customer: { name: customerName, address: null, phone: null }, shop, fabrics, pleatTypes };
}

describe('renderDocumentHtml', () => {
  it('föy HTML içinde TL ve hiçbir fiyat dizgesi yok; teklifte var', () => {
    const production = renderDocumentHtml(buildOrderDocument(input(), 'production'), '');
    const quote = renderDocumentHtml(buildOrderDocument(input(), 'quote'), '');
    for (const price of ['TL', '6.709', '20.127', '8.888', '17.776', '9876', '4.567']) {
      expect(production).not.toContain(price);
    }
    expect(production).not.toContain('Genel Toplam');
    expect(production).not.toContain('İskonto');
    for (const price of ['TL', '6.709', '20.127', '8.888', '17.776']) {
      expect(quote).toContain(price);
    }
    expect(quote).toContain('Genel Toplam');
  });

  it('düzen: teklifte çizim üstte + tam genişlik tablo (F3), föyde yan yana %40 (C4-f)', () => {
    const quote = renderDocumentHtml(buildOrderDocument(input(), 'quote'), '');
    const production = renderDocumentHtml(buildOrderDocument(input(), 'production'), '');
    for (const html of [quote, production]) {
      expect(html).toContain('.win-sketch { flex: 0 0 40%; }');
      expect(html).toContain('.win-stack .win-sketch { flex: none; width: 50%; }');
      expect(html).toContain('.win-stack .win-table { flex: none; width: 100%; }');
    }
    expect(quote).toContain('<div class="win win-stack">');
    expect(production).toContain('<div class="win">');
    expect(production).not.toContain('win-stack"');
  });

  it('logo: PNG data URI varsa img basılır, baş harf kutusu yerine; yoksa baş harf', () => {
    const png = 'data:image/png;base64,iVBORw0KGgo=';
    const doc = buildOrderDocument(input(), 'quote');
    const withLogo = renderDocumentHtml(doc, '', png);
    expect(withLogo).toContain(`<img class="logo-img" src="${png}" alt="">`);
    expect(withLogo).not.toContain('<div class="logo">');
    expect(withLogo).toContain('Yıldırım Perde');

    const without = renderDocumentHtml(doc, '');
    expect(without).not.toContain('<img');
    expect(without).toContain('<div class="logo">YP</div>');
  });

  it('logo: PNG önekli olmayan değer baş harfe düşer, HTML içine girmez', () => {
    const doc = buildOrderDocument(input(), 'production');
    for (const bad of ['data:image/jpeg;base64,AAAA', 'javascript:alert(1)', '"><script>x</script>', 'data:image/png;base64,']) {
      const html = renderDocumentHtml(doc, '', bad);
      expect(html).not.toContain('<img');
      expect(html).not.toContain('<script>x');
      expect(html).toContain('<div class="logo">YP</div>');
    }
  });

  it('müşteri adı HTML kaçışlı basılır', () => {
    const html = renderDocumentHtml(buildOrderDocument(input('<b>&"x'), 'quote'), '');
    expect(html).toContain('&lt;b&gt;&amp;&quot;x');
    expect(html).not.toContain('<b>&"x');
  });

  it('dış kaynak yok; yazı tipi CSS gömülür; firma adresi satır kırar', () => {
    const html = renderDocumentHtml(buildOrderDocument(input(), 'quote'), "@font-face{font-family:'Barlow';}");
    expect(html).not.toContain('fonts.googleapis');
    expect(html).not.toContain('<link');
    expect(html).not.toContain('src="http');
    expect(html).not.toContain('http://');
    expect(html).not.toContain('https://');
    expect(html).toContain("@font-face{font-family:'Barlow';}");
    expect(html).toContain('Bursa<br>Osmangazi');
    expect(html).toContain('>YP<');
  });

  it('eksik ölçü kehribar kutuda, notlar yok', () => {
    const fon: ProductLayer = {
      id: 'l2',
      type: 'fon', segmentId: null, included: true, supplyStatus: 'not_ordered' as const, addons: [], options: { color: null, gather: false, border: null, fringe: null, pompom: null },
      side: 'right',
      width: null,
      height: null,
      pricing: layer.pricing,
      note: 'GIZLI NOT',
    };
    const data = input();
    data.order.rooms[0].windows[0].productLayers.push(fon);
    const html = renderDocumentHtml(buildOrderDocument(data, 'production'), '');
    expect(html).toContain('<span class="miss">?</span>');
    expect(html).not.toContain('GIZLI NOT');
  });

  it('sipariş notu teklif ve föyde var (satırlar korunur, kaçışlanır); model no yok; not boşsa blok yok', () => {
    const data = input();
    data.order.modelNo = 'MODEL-A12';
    data.order.note = 'ilk satır <b>\nikinci satır';
    for (const kind of ['quote', 'production'] as const) {
      const html = renderDocumentHtml(buildOrderDocument(data, kind), '');
      expect(html).toContain('SİPARİŞ NOTU');
      expect(html).toContain('ilk satır &lt;b&gt;\nikinci satır');
      expect(html).not.toContain('<b>');
      expect(html).toContain('white-space: pre-wrap');
      expect(html).not.toContain('MODEL-A12');
    }
    // Teklifte tutar kutusunun üstünde.
    const quoteHtml = renderDocumentHtml(buildOrderDocument(data, 'quote'), '');
    expect(quoteHtml.indexOf('class="note-block"')).toBeLessThan(quoteHtml.indexOf('class="totals"'));

    data.order.note = null;
    for (const kind of ['quote', 'production'] as const) {
      expect(renderDocumentHtml(buildOrderDocument(data, kind), '')).not.toContain('class="note-block"');
    }
  });

  it('teklif HTML içinde hediye kalemi sabit GIFT_LABEL (E2) yazar', () => {
    const data = input();
    data.order.items = [{ id: 'i9', name: 'Halka', quantity: 20, unit: 'adet', unitPrice: 0, supplyStatus: 'not_ordered' }];
    const html = renderDocumentHtml(buildOrderDocument(data, 'quote'), '');
    expect(html.split(GIFT_LABEL)).toHaveLength(3);
  });
});

describe('escapeHtml', () => {
  it('beş özel karakteri kaçırır', () => {
    expect(escapeHtml(`<a href="x">Tom & 'Jerry'</a>`)).toBe(
      '&lt;a href=&quot;x&quot;&gt;Tom &amp; &#39;Jerry&#39;&lt;/a&gt;'
    );
    expect(escapeHtml('düz metin')).toBe('düz metin');
  });
});
