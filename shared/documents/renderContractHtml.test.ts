import type { ShopSettings } from '../domain/catalog';
import {
  buildContractSnapshot,
  contractFileName,
  isContractComplete,
  parseContractSnapshot,
  type ContractSnapshotInput,
  type OrderContract,
} from '../domain/contract';
import type { Order } from '../domain/order';
import type { Signature } from '../domain/signature';
import type { ProductLayer } from '../domain/types';
import { buildOrderDocument, type OrderDocumentInput } from '../domain/document';
import { documentBodyHtml, renderDocumentHtml } from './renderDocumentHtml';
import { renderContractHtml } from './renderContractHtml';

const shop: ShopSettings = { fabricAllowanceCm: null, shopName: 'Yıldırım Perde', shopAddress: 'Bursa', shopPhone: '0224', shopLogo: null, shopTaxOffice: null, shopTaxNumber: null, minPliseM2: null, minMechanicalM2: null, quantityRoundStep: null, ribbonSpacingCm: null , deliveryReminderDays: null};

const layer: ProductLayer = {
  id: 'l1',
  type: 'tul', included: true, supplyStatus: 'not_ordered' as const, supplyOrderedAt: null, addons: [], options: { color: null, gather: null },
  width: null,
  height: null,
  pricing: { fabricId: null, variantId: null, pleatTypeId: null, quantity: 3, quantityManual: true, unitPrice: 6709 },
  note: null,
};

const SIG_A: Signature = { width: 1000, height: 400, strokes: [[10, 20, 300, 25.5], [40, 40, 90, 120]] };
const SIG_B: Signature = { width: 800, height: 300, strokes: [[5, 5, 400, 200]] };

function order(): Order {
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
    discount: 123,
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
}

function contract(clauses: string[], buyerName = 'Kazım', shopOverride: Partial<ShopSettings> = {}): OrderContract {
  const input: ContractSnapshotInput = {
    order: order(),
    customer: { name: buyerName, address: 'Nilüfer', phone: '0532' },
    shop: { ...shop, ...shopOverride },
    clauses: clauses.map((text, index) => ({ id: `k${index}`, sortIndex: index, text, archivedAt: null })),
    fabrics: [],
    pleatTypes: [],
  };
  return {
    snapshot: buildContractSnapshot(input),
    customerSignature: SIG_A,
    customerSignedAt: '2026-10-15T10:00:00.000Z',
    sellerSignature: SIG_B,
    sellerSignedAt: '2026-10-15T10:05:00.000Z',
    customerNationalId: null,
    reopenedAt: null,
  };
}

const FORBIDDEN = ['e-imza', 'elektronik imza', 'yasal olarak', 'noter'];

describe('renderContractHtml logo', () => {
  it('sözleşme başlığı da aynı şeritten logoyu basar; logo yoksa baş harf', () => {
    const png = 'data:image/png;base64,iVBORw0KGgo=';
    expect(renderContractHtml(contract(['x']), '', png)).toContain(`<img class="logo-img" src="${png}" alt="">`);
    const without = renderContractHtml(contract(['x']), '');
    expect(without).not.toContain('<img');
    expect(without).toContain('<div class="logo">');
  });
});

describe('sözleşme: alınan ödemeler (Teslim Revize AT)', () => {
  const PAID = [{ id: 'p1', paidOn: '2026-11-14', amount: 1234, method: null }];
  function contractWith(payments: Order['payments']): OrderContract {
    const input: ContractSnapshotInput = {
      order: { ...order(), payments },
      customer: { name: 'Kazım', address: 'Nilüfer', phone: '0532' },
      shop,
      clauses: [{ id: 'k0', sortIndex: 0, text: 'x', archivedAt: null }],
      fabrics: [],
      pleatTypes: [],
    };
    return { snapshot: buildContractSnapshot(input), customerSignature: SIG_A, customerSignedAt: '2026-10-15T10:00:00.000Z', sellerSignature: SIG_B, sellerSignedAt: '2026-10-15T10:05:00.000Z', customerNationalId: null, reopenedAt: null };
  }

  it('ödemesiz: üç kutu, "Alınan Ödeme" yok', () => {
    const html = renderContractHtml(contractWith([]), '');
    expect(html).not.toContain('Alınan Ödeme');
    expect(contractWith([]).snapshot.document.money.map((box) => box.label)).toEqual(['Tutar', 'Kapora', 'Kalan']);
  });

  it('ödemeli: HTML dört kutu, "Alınan Ödeme" ve ek teklifte ödeme satırı', () => {
    const signed = contractWith(PAID);
    const html = renderContractHtml(signed, '');
    expect(html).toContain('Alınan Ödeme');
    expect(html).toContain('Ödeme ·');
    expect(signed.snapshot.document.money.map((box) => box.label)).toEqual(['Tutar', 'Kapora', 'Alınan Ödeme', 'Kalan']);
  });

  it('imzalı kayıt dondurulmuş: sonradan sipariş ödeme alınca kayıttan çizilen HTML değişmez', () => {
    const signed = contractWith([]);
    const before = renderContractHtml(signed, '');
    const live = { ...order(), payments: PAID };
    expect(live.payments).toHaveLength(1);
    expect(renderContractHtml(signed, '')).toBe(before);
  });

  it('eski (üç kutulu, ödemesiz ek teklifli) saklı görüntü parse edilir ve bozulmadan çizilir', () => {
    const signed = contractWith([]);
    const reparsed = parseContractSnapshot(JSON.stringify(signed.snapshot));
    expect(reparsed).not.toBeNull();
    expect(renderContractHtml({ ...signed, snapshot: reparsed! }, '')).toBe(renderContractHtml(signed, ''));
  });
});

describe('renderContractHtml (test 10)', () => {
  it('maddeler numaralı; metin kaçışlı, satır sonu <br>', () => {
    const html = renderContractHtml(contract(['Birinci <b>&"', 'İkinci\nsatır']), '');
    expect(html).toContain('<span class="c-clause-no">1</span><span>Birinci &lt;b&gt;&amp;&quot;</span>');
    expect(html).toContain('<span class="c-clause-no">2</span><span>İkinci<br>satır</span>');
    expect(html).not.toContain('<b>&"');
  });

  it('müşteri ve firma adı kaçışlı', () => {
    const html = renderContractHtml(contract(['x'], '<i>&"Ali'), '');
    expect(html).toContain('&lt;i&gt;&amp;&quot;Ali');
    expect(html).not.toContain('<i>&"Ali');
  });

  it('iki imza satır içi SVG olarak var (viewBox, oran korunur) ve etiketlerde imza zamanı', () => {
    const html = renderContractHtml(contract(['x']), '');
    expect(html.match(/class="sig-svg"/g)).toHaveLength(2);
    expect(html).toContain('viewBox="0 0 1000 400"');
    expect(html).toContain('viewBox="0 0 800 300"');
    expect(html).toContain('preserveAspectRatio="xMidYMid meet"');
    expect(html).toContain('d="M10 20 L300 25.5 M40 40 L90 120"');
    expect(html).toContain('stroke-linecap="round"');
    expect(html).toMatch(/Satıcı · Yıldırım Perde · imzalandı \d{2}\.\d{2}\.\d{4} \d{2}:\d{2}/);
    expect(html).toMatch(/Alıcı · Kazım · imzalandı \d{2}\.\d{2}\.\d{4} \d{2}:\d{2}/);
  });

  it('ek bölümünde teklif tablosu ve tutar kutusu var, görüntüdeki teklif modelinden çizilir', () => {
    const data = contract(['x']);
    const html = renderContractHtml(data, '');
    expect(html).toContain('EK: SİPARİŞ DETAYI');
    expect(html).toContain('Genel Toplam');
    expect(html).toContain('20.127');
    expect(html).toContain(documentBodyHtml(data.snapshot.quote));
    expect(html.indexOf('EK: SİPARİŞ DETAYI')).toBeGreaterThan(html.indexOf('c-signs'));
  });

  it('görüntü dondurulmuş: canlı veri değişse de HTML aynı kayıttan aynı çıkar', () => {
    const data = contract(['x']);
    expect(renderContractHtml(data, '')).toBe(renderContractHtml(JSON.parse(JSON.stringify(data)), ''));
  });

  it('dış kaynak yok; yazı tipi CSS gömülür; her sayfada altbilgi (sipariş no yok)', () => {
    const html = renderContractHtml(contract(['x']), "@font-face{font-family:'Barlow';}");
    expect(html).not.toContain('fonts.googleapis');
    expect(html).not.toContain('<link');
    expect(html).not.toContain('src="http');
    expect(html).not.toContain('http://');
    expect(html).not.toContain('https://');
    expect(html).toContain("@font-face{font-family:'Barlow';}");
    expect(html).toContain('<div class="c-foot">Satış Sözleşmesi</div>');
    expect(html).toContain('SATIŞ SÖZLEŞMESİ');
  });

  it('(S-a) yasak ifadeler HTML\'de yok', () => {
    const html = renderContractHtml(contract(['Teslim süresi 20 gündür.']), '').toLowerCase();
    for (const phrase of FORBIDDEN) expect(html).not.toContain(phrase);
  });
});

describe('belgede sipariş numarası yok (P1-2)', () => {
  it('sözleşme HTML içinde "Sipariş #" yok; eski anlık görüntüde orderNumber alanı dursa da basılmaz', () => {
    const data = contract(['x']);
    expect(renderContractHtml(data, '')).not.toContain('Sipariş #');
    const old = JSON.parse(JSON.stringify(data));
    old.snapshot.document.orderNumber = 'Sipariş #142';
    old.snapshot.quote.header.orderNumber = 'Sipariş #142';
    expect(renderContractHtml(old, '')).not.toContain('Sipariş #');
    expect(renderContractHtml(old, '')).not.toContain('doc-no');
  });

  it('teklif HTML içinde "Sipariş #" yok; eski anlık görüntüyle de yok (föyde var: Teslim Revize BH)', () => {
    const input: OrderDocumentInput = { order: order(), customer: { name: 'Kazım', address: null, phone: null }, shop, fabrics: [], pleatTypes: [] };
    const doc = buildOrderDocument(input, 'quote');
    expect(renderDocumentHtml(doc, '')).not.toContain('Sipariş #');
    const old = JSON.parse(JSON.stringify(doc));
    old.header.orderNumber = 'Sipariş #142';
    expect(renderDocumentHtml(old, '')).not.toContain('Sipariş #');
  });
});

describe('vergi bilgisi yalnız sözleşmede (P1-4/5)', () => {
  const TAX = { shopTaxOffice: 'Osmangazi', shopTaxNumber: '1234567890' };

  it('dolu: satıcı bloğunda "Vergi Dairesi: X · Vergi No: Y"', () => {
    expect(renderContractHtml(contract(['x'], 'Kazım', TAX), '')).toContain('Vergi Dairesi: Osmangazi · Vergi No: 1234567890');
  });

  it('tek dolu olan da yazılır; boşsa satır yok', () => {
    const onlyOffice = renderContractHtml(contract(['x'], 'Kazım', { shopTaxOffice: 'Osmangazi' }), '');
    expect(onlyOffice).toContain('Vergi Dairesi: Osmangazi');
    expect(onlyOffice).not.toContain('Vergi No');
    const onlyNumber = renderContractHtml(contract(['x'], 'Kazım', { shopTaxNumber: '99' }), '');
    expect(onlyNumber).toContain('Vergi No: 99');
    expect(onlyNumber).not.toContain('Vergi Dairesi');
    expect(renderContractHtml(contract(['x']), '')).not.toContain('Vergi');
  });

  it('kaçışlıdır; teklif ve föyde basılmaz', () => {
    expect(renderContractHtml(contract(['x'], 'Kazım', { shopTaxOffice: '<b>&' }), '')).toContain('Vergi Dairesi: &lt;b&gt;&amp;');
    const input: OrderDocumentInput = { order: order(), customer: null, shop: { ...shop, ...TAX }, fabrics: [], pleatTypes: [] };
    for (const kind of ['quote', 'production'] as const) {
      const html = renderDocumentHtml(buildOrderDocument(input, kind), '');
      expect(html).not.toContain('Vergi');
      expect(html).not.toContain('1234567890');
    }
  });

  it('eski anlık görüntü (satıcıda vergi alanı yok) hatasız basılır', () => {
    const old = JSON.parse(JSON.stringify(contract(['x'], 'Kazım', TAX)));
    delete old.snapshot.document.seller.taxOffice;
    delete old.snapshot.document.seller.taxNumber;
    const html = renderContractHtml(old, '');
    expect(html).toContain('SATIŞ SÖZLEŞMESİ');
    expect(html).not.toContain('Vergi');
  });
});

describe('ödeme şartları ve müşteri TC (P2)', () => {
  function withOrder(extra: Partial<Order>): OrderContract {
    const base = contract(['x']);
    const snapshot = buildContractSnapshot({
      order: { ...order(), ...extra },
      customer: { name: 'Kazım', address: 'Nilüfer', phone: '0532' },
      shop,
      clauses: [{ id: 'k0', sortIndex: 0, text: 'x', archivedAt: null }],
      fabrics: [],
      pleatTypes: [],
    });
    return { ...base, snapshot };
  }

  it('dolu ödeme şartları kalın bölümde, para kutularından sonra ve maddelerden önce', () => {
    const html = renderContractHtml(withOrder({ paymentTerms: 'Kapora peşin' }), '');
    expect(html).toContain('<div class="c-terms"><div class="cap">ÖDEME ŞARTLARI</div><div class="c-terms-text">Kapora peşin</div></div>');
    expect(html.indexOf('c-money')).toBeLessThan(html.indexOf('class="c-terms"'));
    expect(html.indexOf('class="c-terms"')).toBeLessThan(html.indexOf('class="c-clauses"'));
    expect(html).toContain('.c-terms-text { margin-top: 3px; font-size: 14px; font-weight: 700;');
  });

  it('boşken bölüm hiç çizilmez; satır sonu korunur; HTML kaçışlıdır', () => {
    expect(renderContractHtml(withOrder({ paymentTerms: null }), '')).not.toContain('class="c-terms"');
    expect(renderContractHtml(contract(['x']), '')).not.toContain('ÖDEME ŞARTLARI</div>');
    const html = renderContractHtml(withOrder({ paymentTerms: 'a <b>&\nb' }), '');
    expect(html).toContain('a &lt;b&gt;&amp;<br>b');
  });

  it('eski anlık görüntüde (paymentTerms alanı yok) hatasız, bölüm yok', () => {
    const old = JSON.parse(JSON.stringify(contract(['x'])));
    delete old.snapshot.document.paymentTerms;
    expect(renderContractHtml(old, '')).not.toContain('class="c-terms"');
  });

  it('TC alıcı bloğunda doluysa basılır; boşsa satır yok; teklif ve föyde yok', () => {
    const filled = { ...contract(['x']), customerNationalId: '12345678901' };
    expect(renderContractHtml(filled, '')).toContain('T.C. Kimlik No: 12345678901');
    expect(renderContractHtml(contract(['x']), '')).not.toContain('T.C. Kimlik No');
    const input: OrderDocumentInput = { order: order(), customer: { name: 'Kazım', address: null, phone: null }, shop, fabrics: [], pleatTypes: [] };
    for (const kind of ['quote', 'production'] as const) {
      expect(renderDocumentHtml(buildOrderDocument(input, kind), '')).not.toContain('T.C.');
    }
    // Ekin teklifinde de yok.
    expect(renderContractHtml(filled, '').match(/12345678901/g)).toHaveLength(1);
  });
});

describe('isContractComplete, contractFileName', () => {
  it('yalnız iki imza da varken tamam; dosya adı sozlesme-<ad>.pdf (numarasız)', () => {
    const full = contract(['x']);
    expect(isContractComplete(full)).toBe(true);
    expect(isContractComplete({ ...full, sellerSignature: null, sellerSignedAt: null })).toBe(false);
    expect(isContractComplete(null)).toBe(false);
    expect(contractFileName()).toBe('sozlesme.pdf');
    expect(contractFileName('Çağrı Öztürk')).toBe('sozlesme-cagri-ozturk.pdf');
    expect(contractFileName('Çağrı Öztürk', 2)).toBe('sozlesme-cagri-ozturk-2.pdf');
    expect(contractFileName(null, 2)).toBe('sozlesme.pdf');
  });
});

describe('teklif çıktısı gövde parçası dışarı alındıktan sonra değişmez (test 11)', () => {
  it('renderDocumentHtml = başlık + documentBodyHtml; teklif ve föy gövdeleri tam metin olarak içerilir', () => {
    const input: OrderDocumentInput = {
      order: order(),
      customer: { name: 'Kazım', address: null, phone: null },
      shop,
      fabrics: [],
      pleatTypes: [],
    };
    for (const kind of ['quote', 'production'] as const) {
      const doc = buildOrderDocument(input, kind);
      const html = renderDocumentHtml(doc, '');
      expect(html).toContain(documentBodyHtml(doc));
      expect(html.endsWith(`${documentBodyHtml(doc)}</body></html>`)).toBe(true);
    }
  });
});
