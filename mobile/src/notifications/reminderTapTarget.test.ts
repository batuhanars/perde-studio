import { orderIdFromReminderData, reminderTapRoute } from './reminderTapTarget';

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
