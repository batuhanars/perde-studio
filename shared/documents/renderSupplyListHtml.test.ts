import { renderSupplyListHtml } from './renderSupplyListHtml';

it('başlık tarihli; marka telefonu ve fiyat basılmaz, metin kaçışlı', () => {
  const html = renderSupplyListHtml(
    [{
      key: 'a', kind: 'brand', name: 'A <Marka>', brand: { phone: '0555 999' } as never,
      rows: [{
        key: '1', target: { kind: 'layer', layerId: '1' }, orderId: 'o', orderNumber: 24, customerId: 'c', customerName: 'Ayşe',
        place: 'Salon', type: 'Tül', model: 'T1', color: null, size: '180 × 210', quantity: '4,5 mt', status: 'ordered',
        deliveryDate: '2026-12-30', waitingDays: 3, waitingLabel: '3 gündür', delivery: null,
      }],
    }],
    '2026-12-23',
    '',
  );
  expect(html).toContain('Ürün Takibi · 23.12.2026');
  expect(html).toContain('30.12.2026');
  expect(html).toContain('A &lt;Marka&gt;');
  expect(html).not.toContain('0555 999');
  expect(html).not.toContain('₺');
});
