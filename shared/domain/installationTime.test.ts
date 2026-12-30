import { fromCloud } from '../sync/mapping';
import { deliveryCalendar } from './deliveryCalendar';
import { INSTALLATION_ENTRY_TEXT, installationDayText, installationEntryTime, installationJobs, installationOtherTitle } from './installation';
import { installationSet, newOrder, type Order } from './order';

const TODAY = '2026-12-30';
const AT = '2026-12-21T09:00:00.000Z';

function order(number: number, extra: Partial<Order> = {}): Order {
  return { ...newOrder({ id: `o${number}`, customerId: 'c1', number, orderDate: AT }), ...extra };
}

describe('montaj saati', () => {
  it('gün ve saat birlikte yazılır; gün boşalınca saat de boşalır, bozuk saat değiştirmez', () => {
    const set = installationSet(order(1), '2027-01-04', '14:00');
    expect(set).toMatchObject({ installationOn: '2027-01-04', installationTime: '14:00' });
    expect(installationSet(set, '2027-01-04', '14:00')).toBe(set);
    expect(installationSet(set, '2027-01-04', '25:00')).toBe(set);
    expect(installationSet(set, '2027-01-04', null).installationTime).toBeNull();
    expect(installationSet(set, null, '14:00')).toMatchObject({ installationOn: null, installationTime: null });
  });

  it('gün ve saat tek biçimde yazılır', () => {
    expect(installationDayText({ installationOn: '2027-01-04', installationTime: '14:00' })).toBe('04.01.2027 · 14:00');
    expect(installationDayText({ installationOn: '2027-01-04', installationTime: null })).toBe('04.01.2027');
  });

  it('buluttan gelen saniyeli saat HH:MM olur', () => {
    const rows = fromCloud({ cursor: '1', company_settings: null, tables: { orders: [{ id: 'o1', installation_time: '14:00:00' }] } });
    expect(rows.orders?.[0].row.installation_time).toBe('14:00');
  });
});

describe('takvimden montaj', () => {
  const customer = { id: 'c1', archivedAt: null };

  it('müşterinin yazılabilen ve bitmemiş işleri yeniden eskiye gelir; montaj günü olan bunu söyler', () => {
    const orders = [
      order(1),
      order(2, { installationOn: '2027-01-04', installationTime: '14:00' }),
      order(3, { completedAt: AT }),
      order(4, { cancelledAt: AT }),
      order(5, { archivedAt: AT }),
      order(6, { customerId: 'c2' }),
    ];
    const jobs = installationJobs(orders, customer, TODAY);
    expect(jobs.map((job) => job.orderId)).toEqual(['o2', 'o1']);
    expect(jobs[0].current).toBe('Montaj: 04.01.2027 · 14:00');
    expect(jobs[1]).toMatchObject({ label: 'İş #1 · 21.12.2026 · Taslak', current: null });
    expect(installationJobs(orders, { ...customer, archivedAt: AT }, TODAY)).toEqual([]);
    expect(INSTALLATION_ENTRY_TEXT.noOpenJob).toBe('Bu müşterinin açık işi yok.');
    expect(installationOtherTitle('Ayşe')).toBe('Montaj, Ayşe');
    expect(installationOtherTitle('a'.repeat(200))).toHaveLength(120);
  });

  it('günün montajları saat sırasıyla, saatsizler sonda, telefonla gelir', () => {
    const at = (number: number, installationTime: string | null) => order(number, { installationOn: TODAY, installationTime });
    const customers = [{ id: 'c1', name: 'Ayşe', phone: '0500 000 00 00' }];
    const rows = deliveryCalendar([at(1, null), at(2, '15:00'), at(3, '09:30')], customers, TODAY).installationsByDay[TODAY];
    expect(rows.map((row) => [row.number, row.time])).toEqual([[3, '09:30'], [2, '15:00'], [1, null]]);
    expect(rows[0].phone).toBe('0500 000 00 00');
  });

  it('saat alanı seçili işin saatiyle dolar; kullanıcı dokunduysa yazdığı kalır', () => {
    const jobs = installationJobs([order(1, { installationOn: TODAY, installationTime: '14:00' }), order(2)], customer, TODAY);
    const [empty, timed] = jobs;
    expect(installationEntryTime(null, false, timed)).toBe('14:00');
    expect(installationEntryTime(null, false, empty)).toBeNull();
    expect(installationEntryTime(null, false, null)).toBeNull();
    expect(installationEntryTime('16:30', true, timed)).toBe('16:30');
    expect(installationEntryTime(null, true, timed)).toBeNull();
  });
});
