import { newOrder, type Order } from '@shared/domain/order';
import { newCustomer } from '@shared/domain/customer';
import { useCustomerStore } from './customerStore';
import { useMeasurementStore } from './measurementStore';

// Web D2 §3: tabletin store eylemleri ortak kurucularla aynı sonucu verir (davranış değişmedi).

const AT = '2026-12-18T09:00:00.000Z';

/** D2 öncesi `createOrder`ın satır içi literali; kurucunun eşdeğerlik kâhini. */
function legacyOrder(id: string, customerId: string, number: number, orderDate: string): Order {
  return {
    id, customerId, number, status: 'draft', orderDate, deliveryDate: null, modelNo: null, note: null, archivedAt: null,
    discount: null, discountPercent: null, discountDivisor: null, discountIncludesItems: true, paymentTerms: null,
    deposit: null, depositMethod: null, payments: [], lockedAt: null, cancelledAt: null, installationOn: null, installationTime: null, completedAt: null, completionKind: null, onHoldAt: null, onHoldNote: null, depositOn: null, contract: null, items: [], rooms: [],
  };
}

beforeEach(() => {
  jest.useFakeTimers().setSystemTime(new Date(AT));
  useCustomerStore.setState({ customers: [] });
  useMeasurementStore.setState({ orders: [], orderNumberFloor: 0, selectedOrderId: null, rooms: [], selectedRoomId: null, selectedWindowId: null });
});
afterEach(() => jest.useRealTimers());

describe('newOrder', () => {
  it('createOrder çıktısıyla birebir aynı (id ve tarih verilince)', () => {
    const id = useMeasurementStore.getState().createOrder('cust-1');
    const created = useMeasurementStore.getState().orders.find((order) => order.id === id) as Order;
    expect(created).toEqual(newOrder({ id, customerId: 'cust-1', number: 1, orderDate: AT }));
    expect(created).toEqual(legacyOrder(id, 'cust-1', 1, AT));
  });

  it('her çağrıda yeni nesne ve yeni dizi döner (paylaşılan durum yok)', () => {
    const a = newOrder({ id: 'a', customerId: 'c', number: 1, orderDate: AT });
    const b = newOrder({ id: 'b', customerId: 'c', number: 2, orderDate: AT });
    expect(a.rooms).not.toBe(b.rooms);
    expect(a.payments).not.toBe(b.payments);
    expect(a.items).not.toBe(b.items);
  });
});

describe('müşteri kuralları (shared)', () => {
  it('addCustomer ortak kurucuyla aynı kaydı üretir: kırpılmış, aktif', () => {
    const id = useCustomerStore.getState().addCustomer({ name: '  Ali  ', phone: ' 0500 ', address: ' adres ' }) as string;
    const stored = useCustomerStore.getState().customers.find((customer) => customer.id === id);
    expect(stored).toEqual(newCustomer({ id, createdAt: AT, name: '  Ali  ', phone: ' 0500 ', address: ' adres ' }));
    expect(stored).toEqual({ id, name: 'Ali', phone: '0500', address: 'adres', createdAt: AT, archivedAt: null });
  });

  it('newCustomer: üç alandan biri kırpma sonrası boşsa null', () => {
    expect(newCustomer({ id: 'x', createdAt: AT, name: 'Ali', phone: '   ', address: 'a' })).toBeNull();
    expect(newCustomer({ id: 'x', createdAt: AT, name: '', phone: '1', address: 'a' })).toBeNull();
    expect(newCustomer({ id: 'x', createdAt: AT, name: 'Ali', phone: '1', address: '' })?.address).toBeNull();
  });
});
