import type { Customer } from './customer';
import {
  activeCustomers,
  addressMapUrl,
  addressWebMapUrl,
  canCallCustomer,
  canLocateCustomer,
  compareCustomersNewestFirst,
  emptyCustomersMessage,
  filterCustomers,
  foldTurkish,
  initialsFromName,
  isArchived,
  isCreatedThisMonth,
  isCustomerInputComplete,
  matchesCustomerSearch,
  normalizeCustomerInput,
  phoneCallUrl,
} from './customer';

function makeCustomer(overrides: Partial<Customer>): Customer {
  return {
    id: 'id-1',
    name: 'Test Müşteri',
    phone: null,
    address: null,
    createdAt: '2026-09-01T00:00:00.000Z',
    archivedAt: null,
    ...overrides,
  };
}

describe('matchesCustomerSearch', () => {
  it('boş sorgu her müşteriyle eşleşir', () => {
    expect(matchesCustomerSearch({ name: 'Ahmet', phone: null }, '')).toBe(true);
    expect(matchesCustomerSearch({ name: 'Ahmet', phone: null }, '   ')).toBe(true);
  });

  it('Türkçe dotted İ ile yazılan ad, ASCII "ismail" sorgusuyla eşleşir', () => {
    expect(matchesCustomerSearch({ name: 'İsmail Kaya', phone: null }, 'ismail')).toBe(true);
  });

  it('Türkçe aksanlı ad, aksansız ASCII sorguyla eşleşir (Çetin/cetin)', () => {
    expect(matchesCustomerSearch({ name: 'Ayşe Çetin', phone: null }, 'cetin')).toBe(true);
  });

  it('büyük/küçük harf duyarsız', () => {
    expect(matchesCustomerSearch({ name: 'Kazım Yıldırım', phone: null }, 'YILDIRIM')).toBe(true);
  });

  it('telefonda arar', () => {
    expect(matchesCustomerSearch({ name: 'Kazım Yıldırım', phone: '0532 111 22 33' }, '111 22')).toBe(true);
  });

  it('telefon null iken telefon sorgusu eşleşmez', () => {
    expect(matchesCustomerSearch({ name: 'Kazım Yıldırım', phone: null }, '0532')).toBe(false);
  });

  it('eşleşmeyen sorguda false döner', () => {
    expect(matchesCustomerSearch({ name: 'Kazım Yıldırım', phone: '0532 111 22 33' }, 'zzz')).toBe(false);
  });
});

describe('initialsFromName', () => {
  it('ilk iki kelimenin baş harfini büyük olarak alır', () => {
    expect(initialsFromName('Kazım Yıldırım')).toBe('KY');
  });

  it('Türkçe büyütme kuralını uygular (ı → I, i → İ)', () => {
    expect(initialsFromName('ismail ünal')).toBe('İÜ');
  });

  it('tek kelimelik adda tek harf döner', () => {
    expect(initialsFromName('Kazım')).toBe('K');
  });

  it('üç veya daha fazla kelimede yalnız ilk ikisi alınır', () => {
    expect(initialsFromName('Ali Veli Yılmaz')).toBe('AV');
  });

  it('boş/yalnız boşluk adda boş dize döner', () => {
    expect(initialsFromName('   ')).toBe('');
  });
});

describe('isCreatedThisMonth', () => {
  const now = new Date('2026-09-15T12:00:00.000Z');

  it('aynı ay ve yılda true döner', () => {
    expect(isCreatedThisMonth('2026-09-01T00:00:00.000Z', now)).toBe(true);
  });

  it('farklı ayda false döner', () => {
    expect(isCreatedThisMonth('2026-08-30T00:00:00.000Z', now)).toBe(false);
  });

  it('aynı ay farklı yılda false döner', () => {
    expect(isCreatedThisMonth('2025-09-15T00:00:00.000Z', now)).toBe(false);
  });
});

describe('filterCustomers', () => {
  const now = new Date('2026-09-15T12:00:00.000Z');
  const thisMonthCustomer = makeCustomer({ id: '1', name: 'Ayşe Çetin', createdAt: '2026-09-10T00:00:00.000Z' });
  const oldCustomer = makeCustomer({ id: '2', name: 'Kazım Yıldırım', createdAt: '2026-01-05T00:00:00.000Z' });
  const customers = [thisMonthCustomer, oldCustomer];

  it('"all" filtresi hiçbirini elemez', () => {
    expect(filterCustomers(customers, { query: '', filter: 'all' }, now)).toHaveLength(2);
  });

  it('"thisMonth" filtresi yalnız bu ay oluşturulanı bırakır', () => {
    const result = filterCustomers(customers, { query: '', filter: 'thisMonth' }, now);
    expect(result).toEqual([thisMonthCustomer]);
  });

  it('filtre + arama birlikte uygulanır', () => {
    const result = filterCustomers(customers, { query: 'cetin', filter: 'thisMonth' }, now);
    expect(result).toEqual([thisMonthCustomer]);
  });

  it('boş listede boş dizi döner', () => {
    expect(filterCustomers([], { query: '', filter: 'all' }, now)).toEqual([]);
  });
});

describe('phoneCallUrl', () => {
  it('tel: bağlantısı üretir', () => {
    expect(phoneCallUrl('0532 111 22 33')).toBe('tel:0532 111 22 33');
  });
});

describe('addressMapUrl', () => {
  it('geo: bağlantısı üretir, adresi URL-kodlar', () => {
    expect(addressMapUrl('Merkez Mah. No:5')).toBe('geo:0,0?q=Merkez%20Mah.%20No%3A5');
  });
});

describe('canCallCustomer', () => {
  it('telefon doluysa true döner', () => {
    expect(canCallCustomer('0532 111 22 33')).toBe(true);
  });

  it('telefon null ise false döner', () => {
    expect(canCallCustomer(null)).toBe(false);
  });
});

describe('canLocateCustomer', () => {
  it('adres doluysa true döner', () => {
    expect(canLocateCustomer('Merkez Mah.')).toBe(true);
  });

  it('adres null ise false döner', () => {
    expect(canLocateCustomer(null)).toBe(false);
  });
});

describe('isArchived / activeCustomers', () => {
  it('archivedAt null ise aktif, dolu ise arşivli', () => {
    expect(isArchived(makeCustomer({}))).toBe(false);
    expect(isArchived(makeCustomer({ archivedAt: '2026-10-01T00:00:00.000Z' }))).toBe(true);
  });

  it('activeCustomers arşivlileri süzer, sırayı ve referansları korur', () => {
    const a = makeCustomer({ id: 'a' });
    const b = makeCustomer({ id: 'b', archivedAt: '2026-10-01T00:00:00.000Z' });
    const c = makeCustomer({ id: 'c' });
    const result = activeCustomers([a, b, c]);
    expect(result).toEqual([a, c]);
    expect(result[0]).toBe(a);
  });
});

describe('isCustomerInputComplete', () => {
  const full = { name: 'Ayşe', phone: '0532' };

  it('ad ve telefon doluysa true (adres isteğe bağlı, §15)', () => {
    expect(isCustomerInputComplete(full)).toBe(true);
  });

  it.each(['name', 'phone'] as const)('%s boşken ya da yalnız boşluksa false', (field) => {
    expect(isCustomerInputComplete({ ...full, [field]: '' })).toBe(false);
    expect(isCustomerInputComplete({ ...full, [field]: '   ' })).toBe(false);
  });

  it('telefon biçimi doğrulanmaz (§14/4)', () => {
    expect(isCustomerInputComplete({ ...full, phone: 'abc' })).toBe(true);
  });
});

describe('normalizeCustomerInput', () => {
  it.each(['', '   '])('adres %j ise null saklanır, müşteri kabul edilir', (address) => {
    expect(normalizeCustomerInput({ name: ' Ayşe ', phone: ' 0532 ', address })).toEqual({ name: 'Ayşe', phone: '0532', address: null });
  });

  it('telefon boşsa reddedilir', () => {
    expect(normalizeCustomerInput({ name: 'Ayşe', phone: ' ', address: 'Moda' })).toBeNull();
  });
});

describe('emptyCustomersMessage', () => {
  it('hiç kayıt yok: "Henüz müşteri eklenmedi."', () => {
    expect(emptyCustomersMessage(0, 0)).toBe('Henüz müşteri eklenmedi.');
  });
  it('kayıt var ama hepsi arşivli: "Aktif müşteri yok."', () => {
    expect(emptyCustomersMessage(3, 0)).toBe('Aktif müşteri yok.');
  });
  it('aktif müşteri var: boş durum yok', () => {
    expect(emptyCustomersMessage(3, 1)).toBeNull();
    expect(emptyCustomersMessage(1, 1)).toBeNull();
  });
});

describe('foldTurkish kâhin testi (Arama Hızı H1-a)', () => {
  // Eski uygulama: yerel ayarlı küçültme. Yeni uygulama bununla birebir aynı olmalı.
  const oldFold = (text: string): string =>
    text.toLocaleLowerCase('tr-TR').replace(/[çğıöşü]/g, (char) => ({ ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u' })[char] ?? char);

  const corpus = [
    '',
    ' ',
    'İ',
    'I',
    'ı',
    'i',
    'Ç',
    'Ş',
    'Ğ',
    'Ü',
    'Ö',
    'ç ş ğ ü ö',
    'İSMAİL ışık',
    'IĞDIR',
    'ISPARTA ıspanak İzmir',
    'Çocuk Odası',
    'Yatak Odası 2',
    'Salon 1',
    'Taç Gold V2',
    'İpek Eski',
    'ÇİÇEK Şeffaf Tül',
    '0500 123 45 67',
    '#142',
    '(+90) 533-59',
    'Ali, Veli; Ayşe.',
    'ŞÖFÖR ÜĞÜR',
    'abcXYZ',
  ];

  it.each(corpus)('eski uygulamayla aynı: %j', (text) => {
    expect(foldTurkish(text)).toBe(oldFold(text));
  });
});

describe('compareCustomersNewestFirst / filterCustomers sırası (Teslim D-a)', () => {
  const make = (id: string, createdAt: string): Customer => ({
    id,
    name: id,
    phone: '1',
    address: 'x',
    createdAt,
    archivedAt: null,
  });

  it('createdAt azalan, eşitlikte id artan', () => {
    const list = [
      make('b', '2026-10-01T00:00:00.000Z'),
      make('z', '2026-10-03T00:00:00.000Z'),
      make('a', '2026-10-01T00:00:00.000Z'),
    ];
    expect([...list].sort(compareCustomersNewestFirst).map((c) => c.id)).toEqual(['z', 'a', 'b']);
  });

  it('filterCustomers sonucu da en yeni üstte; kaynak dizi değişmez', () => {
    const list = [make('eski', '2026-10-01T00:00:00.000Z'), make('yeni', '2026-10-05T00:00:00.000Z')];
    const result = filterCustomers(list, { query: '', filter: 'all' });
    expect(result.map((c) => c.id)).toEqual(['yeni', 'eski']);
    expect(list.map((c) => c.id)).toEqual(['eski', 'yeni']);
  });
});

describe('addressWebMapUrl', () => {
  it('https ile başlar, Türkçe karakter ve boşluğu kodlar', () => {
    const url = addressWebMapUrl('Çankaya Mah. 5/A Kayseri');
    expect(url.startsWith('https://www.google.com/maps/search/?api=1&query=')).toBe(true);
    expect(url).toBe(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent('Çankaya Mah. 5/A Kayseri')}`);
    expect(url).not.toContain(' ');
  });
});
