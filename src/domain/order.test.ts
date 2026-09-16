import { canOpenMeasurementScreen, nextOrderNumber, type Order } from './order';

describe('nextOrderNumber', () => {
  it('boş listede 1 döner', () => {
    expect(nextOrderNumber([])).toBe(1);
  });

  it('tek siparişte bir fazlasını döner', () => {
    expect(nextOrderNumber([{ number: 5 }])).toBe(6);
  });

  it('en büyük numarayı esas alır, dizi sırasını değil', () => {
    expect(nextOrderNumber([{ number: 2 }, { number: 7 }, { number: 4 }])).toBe(8);
  });

  it('araya silinmiş numara varsa boşluğu doldurmaz — en büyük + 1 kalır', () => {
    // Sipariş 1, 2, 3 oluşturuldu; 2 silindi. Kalan [1, 3]. Sayıya göre
    // türetilseydi ("2 sipariş var" → +1) "3" üretilir, mevcut "3" ile
    // çakışırdı — Oda N'deki hatanın aynısı (measurementStore.nextRoomName).
    expect(nextOrderNumber([{ number: 1 }, { number: 3 }])).toBe(4);
  });
});

describe('canOpenMeasurementScreen', () => {
  it('sipariş seçiliyken true döner', () => {
    expect(canOpenMeasurementScreen('order-1')).toBe(true);
  });

  it('seçili sipariş yokken false döner', () => {
    expect(canOpenMeasurementScreen(null)).toBe(false);
  });
});

/** Tip sözleşmesi derleme zamanında sınanır — §6'daki alanların birebir karşılığı. */
describe('Order tipi', () => {
  it('boş F1-4 alanlarıyla ve boş oda listesiyle kurulabilir', () => {
    const order: Order = {
      id: 'order-1',
      customerId: 'customer-1',
      number: 1,
      mode: 'detailed',
      status: 'draft',
      orderDate: new Date().toISOString(),
      deliveryDate: null,
      modelNo: null,
      note: null,
      rooms: [],
    };

    expect(order.deliveryDate).toBeNull();
    expect(order.modelNo).toBeNull();
    expect(order.note).toBeNull();
  });
});
