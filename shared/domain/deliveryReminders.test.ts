import { buildDeliveryReminders, isValidReminderDays, MAX_REMINDERS } from './deliveryReminders';
import type { Order } from './order';
import { createGuneslik, createTul } from './product';
import type { SupplyStatus } from './supplyStatus';

// Teslim Revize AK: teslim bildirimi çekirdeği. Saatler YEREL kurulur, test de yerel `Date` bileşenleriyle okur.

const NOW = new Date(2026, 10, 5, 8, 0, 0); // 5 Kasım 2026 08:00 yerel
const customers = [
  { id: 'c1', name: 'Ayşe' },
  { id: 'c2', name: 'Kazım' },
];

function order(id: string, overrides: Partial<Order> = {}, statuses: SupplyStatus[] = ['not_ordered']): Order {
  const layers = statuses.map((status) => ({ ...createTul(), supplyStatus: status, supplyOrderedAt: null }));
  return {
    id,
    customerId: 'c1',
    number: 7,
    status: 'measuring',
    orderDate: '2026-10-01T12:00:00.000Z',
    deliveryDate: '2026-11-20',
    modelNo: null,
    note: null,
    archivedAt: null,
    discount: null,
    discountPercent: null,
    discountDivisor: null,
    discountIncludesItems: true,
    paymentTerms: null,
    deposit: null,
    depositMethod: null, payments: [],
    lockedAt: null,
    cancelledAt: null, installationOn: null, installationTime: null, completedAt: null, completionKind: null, onHoldAt: null, onHoldNote: null, depositOn: null,
    contract: null,
    items: [],
    rooms: [{ id: `${id}-r`, sortIndex: 0, name: 'Salon', windows: [{ id: `${id}-w`, sortIndex: 0, widthSegments: [], leftHeight: null, rightHeight: null, productLayers: layers, canvasPosition: { x: 0, y: 0 }, note: null }] }],
    ...overrides,
  };
}

describe('buildDeliveryReminders: atlama kuralları', () => {
  it('gün ayarı boşsa (null) hiçbir şey kurulmaz', () => {
    expect(buildDeliveryReminders([order('o1')], customers, null, NOW)).toEqual([]);
  });

  it('geçersiz ayar (eksi, kesirli) kurulmaz', () => {
    expect(buildDeliveryReminders([order('o1')], customers, -1, NOW)).toEqual([]);
    expect(buildDeliveryReminders([order('o1')], customers, 2.5, NOW)).toEqual([]);
    expect(isValidReminderDays(0)).toBe(true);
    expect(isValidReminderDays(null)).toBe(false);
  });

  it('arşivli sipariş atlanır', () => {
    expect(buildDeliveryReminders([order('o1', { archivedAt: '2026-11-01T00:00:00.000Z' })], customers, 3, NOW)).toEqual([]);
  });

  it('tamamlanmış iş atlanır; montaj günü ileride olsa da açık işin hatırlatması kurulur', () => {
    const done = order('a', { lockedAt: 'x', completedAt: 'x', completionKind: 'installed' });
    expect(buildDeliveryReminders([done], customers, 1, NOW)).toEqual([]);
    expect(buildDeliveryReminders([order('b', { installationOn: '2026-12-01' })], customers, 1, NOW)).toHaveLength(1);
  });

  it('teslim tarihi boş ya da bozuk sipariş atlanır', () => {
    expect(buildDeliveryReminders([order('o1', { deliveryDate: null }), order('o2', { deliveryDate: '2026-02-31' }), order('o3', { deliveryDate: 'yarın' })], customers, 3, NOW)).toEqual([]);
  });

  it('hiç satırı olmayan sipariş atlanır (total === 0)', () => {
    expect(buildDeliveryReminders([order('o1', {}, [])], customers, 3, NOW)).toEqual([]);
    // Yalnız dahil olmayan katman da satır sayılmaz.
    const onlyOut = order('o2');
    onlyOut.rooms[0].windows[0].productLayers = [{ ...createTul(), included: false }];
    expect(buildDeliveryReminders([onlyOut], customers, 3, NOW)).toEqual([]);
  });

  it('bildirim anı geçmişse ya da tam şimdiyse atlanır; bir dakika sonrası kurulur', () => {
    const delivery = order('o1', { deliveryDate: '2026-11-08' }); // 3 gün önce = 5 Kasım 09:00
    expect(buildDeliveryReminders([delivery], customers, 3, new Date(2026, 10, 5, 9, 1))).toEqual([]);
    expect(buildDeliveryReminders([delivery], customers, 3, new Date(2026, 10, 5, 9, 0))).toEqual([]);
    expect(buildDeliveryReminders([delivery], customers, 3, new Date(2026, 10, 5, 8, 59))).toHaveLength(1);
    // Teslim günü geçmiş sipariş: gecikme bildirimi yok.
    expect(buildDeliveryReminders([order('o2', { deliveryDate: '2026-11-01' })], customers, 0, NOW)).toEqual([]);
  });
});

describe('buildDeliveryReminders: zaman', () => {
  it('teslimden N gün önce, yerel 09:00 (gün sınırı ve ay geçişi)', () => {
    const [reminder] = buildDeliveryReminders([order('o1', { deliveryDate: '2026-12-02' })], customers, 3, NOW);
    expect(reminder.at.getFullYear()).toBe(2026);
    expect(reminder.at.getMonth()).toBe(10); // Kasım
    expect(reminder.at.getDate()).toBe(29);
    expect(reminder.at.getHours()).toBe(9);
    expect(reminder.at.getMinutes()).toBe(0);
  });

  it('yıl geçişi', () => {
    const [reminder] = buildDeliveryReminders([order('o1', { deliveryDate: '2027-01-02' })], customers, 5, NOW);
    expect([reminder.at.getFullYear(), reminder.at.getMonth(), reminder.at.getDate(), reminder.at.getHours()]).toEqual([2026, 11, 28, 9]);
  });

  it('0 gün: teslim günü 09:00, başlık "teslim bugün"', () => {
    const [reminder] = buildDeliveryReminders([order('o1', { deliveryDate: '2026-11-06' })], customers, 0, NOW);
    expect([reminder.at.getDate(), reminder.at.getHours()]).toEqual([6, 9]);
    expect(reminder.title).toBe('Ayşe, teslim bugün');
  });
});

describe('buildDeliveryReminders: metin', () => {
  it('başlık: müşteri adı ve kalan gün; müşteri yoksa İş #numara', () => {
    const [named] = buildDeliveryReminders([order('o1')], customers, 3, NOW);
    expect(named.title).toBe('Ayşe, teslime 3 gün kaldı');
    const [orphan] = buildDeliveryReminders([order('o2', { customerId: 'yok', number: 42 })], customers, 1, NOW);
    expect(orphan.title).toBe('İş #42, teslime 1 gün kaldı');
  });

  it('gövde: mağazada olmayan varsa sayılar, sıfır olan parça yazılmaz', () => {
    const mixed = order('o1', {}, ['not_ordered', 'not_ordered', 'ordered', 'in_production', 'in_shop']);
    expect(buildDeliveryReminders([mixed], customers, 3, NOW)[0].body).toBe('4 ürün henüz mağazada değil: 2 sipariş edilmedi, 1 sipariş verildi, 1 atölyede');
    const partial = order('o2', {}, ['in_production', 'in_shop']);
    expect(buildDeliveryReminders([partial], customers, 3, NOW)[0].body).toBe('1 ürün henüz mağazada değil: 1 atölyede');
  });

  it('gövde: hepsi mağazadaysa Tüm ürünler mağazada', () => {
    const done = order('o1', {}, ['in_shop', 'in_shop']);
    expect(buildDeliveryReminders([done], customers, 3, NOW)[0].body).toBe('Tüm ürünler mağazada');
  });

  it('gövde ek kalem ve aksesuarı da sayar', () => {
    const o = order('o1', { items: [{ id: 'i1', name: 'Korniş', quantity: 1, unit: 'mt', unitPrice: 10, supplyStatus: 'ordered', supplyOrderedAt: null }] }, ['in_shop']);
    o.rooms[0].windows[0].productLayers = [{ ...createGuneslik(), supplyStatus: 'in_shop', supplyOrderedAt: null, addons: [{ id: 'a', name: 'Motor', unit: 'adet', quantity: 1, unitPrice: null, source: 'manual', supplyStatus: 'not_ordered', supplyOrderedAt: null }] }];
    expect(buildDeliveryReminders([o], customers, 3, NOW)[0].body).toBe('2 ürün henüz mağazada değil: 1 sipariş edilmedi, 1 sipariş verildi');
  });
});

describe('buildDeliveryReminders: sıra ve sınır', () => {
  it('en erken bildirim önce', () => {
    const later = order('later', { deliveryDate: '2026-12-10' });
    const sooner = order('sooner', { deliveryDate: '2026-11-12' });
    const middle = order('middle', { customerId: 'c2', deliveryDate: '2026-11-25' });
    expect(buildDeliveryReminders([later, sooner, middle], customers, 2, NOW).map((reminder) => reminder.orderId)).toEqual(['sooner', 'middle', 'later']);
  });

  it(`en çok ${MAX_REMINDERS} bildirim, en erken olanlar kalır`, () => {
    const many: Order[] = [];
    for (let index = 0; index < MAX_REMINDERS + 20; index += 1) {
      const date = new Date(2027, 0, 1 + index);
      const day = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
      many.push(order(`o${index}`, { deliveryDate: day }));
    }
    const reminders = buildDeliveryReminders([...many].reverse(), customers, 1, NOW);
    expect(reminders).toHaveLength(MAX_REMINDERS);
    expect(reminders[0].orderId).toBe('o0');
    expect(reminders[MAX_REMINDERS - 1].orderId).toBe(`o${MAX_REMINDERS - 1}`);
  });
});
