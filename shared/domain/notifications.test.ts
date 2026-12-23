import { parseNotificationList } from './notifications';

it('notifications_list yanıtını ayrıştırır; boş alanlar null', () => {
  expect(
    parseNotificationList({
      unread_count: 2,
      items: [
        { id: 'n1', kind: 'delivery_due', order_id: 'o1', title: 'B', body: 'G', created_at: '2026-12-23T06:00:00Z', read_at: null },
        { id: 'n2', kind: 'subscription_expiring', order_id: null, title: 'A', body: 'H', created_at: '2026-12-22T06:00:00Z', read_at: '2026-12-22T07:00:00Z' },
      ],
    }),
  ).toEqual({
    unreadCount: 2,
    items: [
      { id: 'n1', kind: 'delivery_due', orderId: 'o1', refId: null, title: 'B', body: 'G', createdAt: '2026-12-23T06:00:00Z', readAt: null },
      { id: 'n2', kind: 'subscription_expiring', orderId: null, refId: null, title: 'A', body: 'H', createdAt: '2026-12-22T06:00:00Z', readAt: '2026-12-22T07:00:00Z' },
    ],
  });
  expect(parseNotificationList({ items: [{ id: 'n3', kind: 'support_reply', order_id: null, ref_id: 'r1' }] }).items[0]).toMatchObject({
    kind: 'support_reply',
    orderId: null,
    refId: 'r1',
  });
  expect(parseNotificationList(null)).toEqual({ unreadCount: 0, items: [] });
});
