import { canOpenReminderRoute, orderIdFromReminderData, reminderTapRoute } from './reminderTapTarget';

const orders = [
  { id: 'o1', archivedAt: null },
  { id: 'o2', archivedAt: '2026-11-01T00:00:00.000Z' },
];

describe('reminderTapRoute', () => {
  it('aktif siparişin özetine gider', () => {
    expect(reminderTapRoute(orders, { orderId: 'o1' })).toBe('/orders/o1/summary');
  });

  it('silinmiş ya da arşivli sipariş: yalnız uygulama açılır', () => {
    expect(reminderTapRoute(orders, { orderId: 'yok' })).toBeNull();
    expect(reminderTapRoute(orders, { orderId: 'o2' })).toBeNull();
  });

  it('bozuk veri: yönlendirme yok', () => {
    for (const data of [undefined, null, 'o1', {}, { orderId: 5 }, { orderId: '' }]) {
      expect(orderIdFromReminderData(data)).toBeNull();
      expect(reminderTapRoute(orders, data)).toBeNull();
    }
  });
});

describe('canOpenReminderRoute', () => {
  const route = '/orders/o1/summary';

  it('bekleyen hedef yoksa açılmaz', () => {
    expect(canOpenReminderRoute(null, true, '/customers')).toBe(false);
  });

  it('yönlendirici hazır değilse bekler', () => {
    expect(canOpenReminderRoute(route, false, '/customers')).toBe(false);
  });

  it('kök yönlendirme bitmemişse (yol "/", boş ya da yok) bekler', () => {
    for (const pathname of ['/', '', null, undefined]) expect(canOpenReminderRoute(route, true, pathname)).toBe(false);
  });

  it('yol kökten ayrılınca (müşteriler ya da başka ekran) açılır', () => {
    expect(canOpenReminderRoute(route, true, '/customers')).toBe(true);
    expect(canOpenReminderRoute(route, true, '/orders/o9/measurement')).toBe(true);
  });
});
