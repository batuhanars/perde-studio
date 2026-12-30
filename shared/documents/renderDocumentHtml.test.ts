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
    brand: 'Taç', brandId: null,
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
  type: 'tul', included: true, supplyStatus: 'not_ordered' as const, supplyOrderedAt: null, addons: [], options: { color: null, gather: null },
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
    depositMethod: null, payments: [],
    lockedAt: '2026-10-12T10:00:00.000Z',
    cancelledAt: null, installationOn: null, installationTime: null, completedAt: null, completionKind: null, onHoldAt: null, onHoldNote: null, depositOn: null,
    contract: null,
    items: [{ id: 'i1', name: 'Korniş', quantity: 2, unit: 'adet', unitPrice: 8888, supplyStatus: 'not_ordered', supplyOrderedAt: null }],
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

describe('renderDocumentHtml: ödemeler (Teslim Revize AR)', () => {
  const payments = [
    { id: 'p1', paidOn: '2026-11-14', amount: 1234, method: null },
    { id: 'p2', paidOn: '2026-11-20', amount: 777, method: null },
  ];
  const withPayments = () => {
    const data = input();
    return { ...data, order: { ...data.order, payments } };
  };

  it('teklifte kapora satırından sonra ödeme satırları ve düşmüş Kalan var; sıra kapora, ödemeler, Kalan', () => {
    const data = withPayments();
    const doc = buildOrderDocument(data, 'quote');
    const html = renderDocumentHtml(doc, '');
    expect(html).toContain('Ödeme · 14.11.2026');
    expect(html).toContain('Ödeme · 20.11.2026');
    expect(html).toContain('1.234');
    expect(html).toContain('777');
    expect(html.indexOf('Alınan Kapora')).toBeLessThan(html.indexOf('Ödeme · 14.11.2026'));
    expect(html.indexOf('Ödeme · 20.11.2026')).toBeLessThan(html.lastIndexOf('Kalan'));
    expect(doc.money.map((line) => line.label)).toEqual([
      ...buildOrderDocument(input(), 'quote').money.slice(0, -1).map((line) => line.label),
      'Ödeme · 14.11.2026',
      'Ödeme · 20.11.2026',
      'Kalan',
    ]);
    const remaining = doc.money[doc.money.length - 1];
    expect(remaining.tone).toBe('hero');
    const without = buildOrderDocument(input(), 'quote').money;
    const base = without[without.length - 1].value;
    expect(remaining.value).not.toBe(base);
    // Ödeme satırı kapora satırıyla aynı ton (düz).
    expect(doc.money.filter((line) => line.label.startsWith('Ödeme')).map((line) => line.tone)).toEqual(['plain', 'plain']);
  });

  it('ödeme yoksa teklif bugünkü gibi (ödeme satırı yok)', () => {
    expect(renderDocumentHtml(buildOrderDocument(input(), 'quote'), '')).not.toContain('Ödeme');
  });

  it('föyde hiçbir para ve ödeme metni yok', () => {
    const html = renderDocumentHtml(buildOrderDocument(withPayments(), 'production'), '');
    for (const text of ['Ödeme', 'Kalan', 'Kapora', '1.234', '777', 'TL']) expect(html).not.toContain(text);
  });
});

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
    expect(production).toContain('<div class="win win-stack">'); // imalat föyü de çizim üstte, tablo altta (BJ)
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
      type: 'fon', segmentId: null, included: true, supplyStatus: 'not_ordered' as const, supplyOrderedAt: null, addons: [], options: { color: null, gather: false, border: null, fringe: null, pompom: null },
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
      expect(html).toContain(kind === 'quote' ? 'SİPARİŞ NOTU' : 'İŞ NOTU');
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
    data.order.items = [{ id: 'i9', name: 'Halka', quantity: 20, unit: 'adet', unitPrice: 0, supplyStatus: 'not_ordered', supplyOrderedAt: null }];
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

// Teslim Revize AO4: ek kalemli perde grubu, işaretli tutar kutusu ve eski (imzalı sözleşme) görüntü uyumu.
describe('renderDocumentHtml: perde grubu (AO4)', () => {
  const addon = (id: string, name: string, quantity: number | null, unitPrice: number | null, source: 'manual' | 'variant') => ({
    id, name, unit: 'adet' as const, quantity, unitPrice, source, supplyStatus: 'not_ordered' as const, supplyOrderedAt: null,
  });
  function grouped(): OrderDocumentInput {
    const base = input();
    const withAddons: ProductLayer = {
      ...layer,
      addons: [addon('a1', 'Fark kalemi', 3, 100, 'variant'), addon('a2', 'Montaj', 1, 500, 'manual')],
    } as ProductLayer;
    const order = { ...base.order, rooms: [{ ...base.order.rooms[0], windows: [{ ...base.order.rooms[0].windows[0], productLayers: [withAddons, { ...layer, id: 'l2' } as ProductLayer] }] }] };
    return { ...base, order };
  }

  it('teklif: "+" ek kalem satırları, rozetsiz, alt toplam yalnız ek kalemli perdede', () => {
    const html = renderDocumentHtml(buildOrderDocument(grouped(), 'quote'), '');
    expect(html).toContain('+ Fark kalemi');
    expect(html).toContain('+ Montaj');
    expect(html.match(/<div class="tr cols-quote group-total">/g)!.length).toBe(1);
    expect(html).toContain('Tül 1 toplamı');
    // Ek kalem satırı kendinden önceki satırla birlikte kalmaya çalışır.
    expect(html).toContain('keep');
  });

  it('föy: "+" kalemler var, tür farkı yok, fiyat ve alt toplam yok', () => {
    const doc = buildOrderDocument(grouped(), 'production');
    const html = renderDocumentHtml(doc, '');
    expect(html).toContain('+ Montaj');
    expect(html).not.toContain('Fark kalemi');
    expect(html).not.toContain('toplamı');
    expect(html).not.toContain('group-total"');
    const quote = buildOrderDocument(grouped(), 'quote');
    const count = (d: typeof doc | typeof quote) => d.rooms.flatMap((room) => room.windows.flatMap((w) => w.lines)).length;
    expect(count(doc)).toBe(count(quote) - 1);
    expect(JSON.stringify(doc)).not.toContain('groupTotal');
  });

  it('tutar kutusu işaretli; iskontoda çift eksi yok', () => {
    const quote = buildOrderDocument(grouped(), 'quote');
    expect(quote.money.find((line) => line.label === 'İskonto')!.sign).toBe('−');
    const html = renderDocumentHtml(quote, '');
    expect(html).toContain('t-sign');
    expect(html).not.toContain('−−');
    expect(html).not.toContain('-−');
  });

  it('eski biçimli görüntü (addon/groupTotal/sign alanları yok) bugünkü gibi düz satırlarla çizilir', () => {
    const fresh = JSON.parse(JSON.stringify(buildOrderDocument(input(), 'quote')));
    // Eski görüntüde bu alanlar hiç yoktu.
    for (const room of fresh.rooms) for (const w of room.windows) for (const line of w.lines) { delete line.addon; delete line.groupTotal; }
    for (const line of fresh.money) delete line.sign;
    fresh.money.find((line: { label: string }) => line.label === 'İskonto').value = '−9.876 TL';
    const html = renderDocumentHtml(fresh, '');
    expect(html).not.toContain('<div class="tr cols-quote group-total"');
    expect(html).not.toContain('addon-line"');
    expect(html).not.toContain('class="t-sign"');
    expect(html).not.toContain(' keep"');
    expect(html).not.toContain('t-eq"');
    expect(html).toContain('−9.876 TL');
    expect(html).toContain('Tül');
  });
});

describe('renderDocumentHtml: ödeme türü (Teslim Revize AU)', () => {
  const typed = () => {
    const data = input();
    return {
      ...data,
      order: {
        ...data.order,
        deposit: 5000,
        depositMethod: 'cash' as const,
        payments: [{ id: 'p1', paidOn: '2026-11-14', amount: 1234, method: 'transfer' as const }],
      },
    };
  };

  it('teklifte tür satır etiketlerinde görünür', () => {
    const html = renderDocumentHtml(buildOrderDocument(typed(), 'quote'), '');
    expect(html).toContain('Ödeme · 14.11.2026 · Havale/EFT');
    expect(html).toContain('Alınan Kapora · Nakit');
  });

  it('föyde tür ve ödeme metni yok', () => {
    const html = renderDocumentHtml(buildOrderDocument(typed(), 'production'), '');
    for (const text of ['Havale', 'Nakit', 'Kredi', 'Ödeme', 'Kapora']) expect(html).not.toContain(text);
  });
});

describe('imalat föyünde müşteriden yalnız ad (Teslim Revize BH, BO)', () => {
  it('İş #N · ad · tarih basılır; telefon, adres ve "Müşteri" başlığı basılmaz; teklif müşteriyi basmaya devam eder', () => {
    const data = input('Zeynep Kaya');
    data.customer = { name: 'Zeynep Kaya', address: 'Gizli Sokak 5', phone: '0555 111 22 33' };
    const production = renderDocumentHtml(buildOrderDocument(data, 'production'), '');
    for (const secret of ['Gizli Sokak', '0555 111', '>Müşteri<']) expect(production).not.toContain(secret);
    expect(production).toMatch(/İş #\d+ · Zeynep Kaya · /);
    expect(production).not.toContain('Sipariş');
    const quote = renderDocumentHtml(buildOrderDocument(data, 'quote'), '');
    expect(quote).toContain('Zeynep Kaya');
    expect(quote).toContain('>Müşteri<');
  });

  it('üst "İş" etiketi tekrarı yok; not başlığı İŞ NOTU, teklifte SİPARİŞ NOTU (BJ)', () => {
    const data = input();
    data.order.note = 'not';
    const production = renderDocumentHtml(buildOrderDocument(data, 'production'), '');
    expect(production).not.toContain('<div class="cap">İş</div>');
    expect(production).toContain('>İŞ NOTU<');
    expect(production).not.toContain('SİPARİŞ NOTU');
    expect(production).not.toContain('SİPARİŞE DAHİL DEĞİL');
    const quote = renderDocumentHtml(buildOrderDocument(data, 'quote'), '');
    expect(quote).toContain('SİPARİŞ NOTU');
    expect(quote).not.toContain('>İŞ NOTU<');
  });

  it('föy modelinde müşteri alanı yok', () => {
    expect('customer' in buildOrderDocument(input(), 'production')).toBe(false);
  });
});
