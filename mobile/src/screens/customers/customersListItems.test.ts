import type { ArchiveSearchResult, OrderResult } from '@shared/domain/archiveSearch';
import type { Customer } from '@shared/domain/customer';
import { buildCustomersListItems } from './customersListItems';

const customers = ['a', 'b', 'c'].map((id) => ({ id, name: id }) as Customer);
const orders = ['o1', 'o2'].map((id) => ({ order: { id }, customer: null, matchText: '' }) as unknown as OrderResult);

function result(extra: Partial<ArchiveSearchResult>): ArchiveSearchResult {
  return { showCustomers: false, customers: [], showOrders: false, orders: [], isEmpty: false, ...extra };
}

describe('buildCustomersListItems', () => {
  it('müşteriler iki sütunda satırlara bölünür, boşluklar eski yerleşimle aynı', () => {
    const items = buildCustomersListItems(result({ showCustomers: true, customers }), 2);
    expect(items.map((i) => i.kind)).toEqual(['title', 'cards', 'cards']);
    expect(items[1]).toMatchObject({ gapBefore: 'item' });
    expect(items[1].kind === 'cards' && items[1].customers.map((c) => c.id)).toEqual(['a', 'b']);
    expect(items[2].kind === 'cards' && items[2].customers.map((c) => c.id)).toEqual(['c']);
  });

  it('tek sütunda her satır bir kart', () => {
    const items = buildCustomersListItems(result({ showCustomers: true, customers }), 1);
    expect(items.filter((i) => i.kind === 'cards')).toHaveLength(3);
  });

  it('iki bölüm: sipariş başlığı 24, tablo başlığı 12, son satır işaretli', () => {
    const items = buildCustomersListItems(result({ showCustomers: true, customers, showOrders: true, orders }), 2);
    expect(items.map((i) => i.kind)).toEqual(['title', 'cards', 'cards', 'title', 'tableHeader', 'orderRow', 'orderRow']);
    expect(items[3]).toMatchObject({ text: 'İşler · 2', gapBefore: 'section' });
    expect(items[4]).toMatchObject({ gapBefore: 'item', hasRows: true });
    expect(items[5]).toMatchObject({ last: false });
    expect(items[6]).toMatchObject({ last: true });
  });

  it('yalnız siparişler: başlık boşluksuz; sıfır satırda tablo başlığı tek', () => {
    const items = buildCustomersListItems(result({ showCustomers: true, customers, showOrders: true, orders: [] }), 2);
    const tableHeader = items.find((i) => i.kind === 'tableHeader');
    expect(tableHeader).toMatchObject({ hasRows: false });
    const only = buildCustomersListItems(result({ showOrders: true, orders }), 2);
    expect(only[0]).toMatchObject({ kind: 'title', gapBefore: 'none' });
  });

  describe('gruplu (Müşteri Gruplama)', () => {
    const groups = [
      { key: 'active' as const, label: 'Devam eden', customers },
      { key: 'new' as const, label: 'Yeni müşteri', customers: [{ id: 'd' } as Customer] },
    ];
    const full = result({ showCustomers: true, customers: [...customers, { id: 'd' } as Customer] });

    it('toplam başlık kalır; grup başlıkları sayıyla, kartlar altında', () => {
      const items = buildCustomersListItems(full, 2, { groups, collapsed: [] });
      expect(items.map((i) => i.kind)).toEqual(['title', 'group', 'cards', 'cards', 'group', 'cards']);
      expect(items[0]).toMatchObject({ text: 'Müşteriler · 4' });
      expect(items[1]).toMatchObject({ key: 'group-active', text: 'Devam eden · 3', open: true });
      expect(items[4]).toMatchObject({ text: 'Yeni müşteri · 1', open: true });
    });

    it('kapalı grubun kartları öğe üretmez', () => {
      const items = buildCustomersListItems(full, 2, { groups, collapsed: ['active'] });
      expect(items.map((i) => i.kind)).toEqual(['title', 'group', 'group', 'cards']);
      expect(items[1]).toMatchObject({ open: false, text: 'Devam eden · 3' });
    });

    it('gruplama verilmezse liste düz', () => {
      expect(buildCustomersListItems(full, 2).map((i) => i.kind)).toEqual(['title', 'cards', 'cards']);
    });
  });

  it('boş sonuç yalnız boş metin öğesi', () => {
    expect(buildCustomersListItems(result({ isEmpty: true }), 2).map((i) => i.kind)).toEqual(['empty']);
  });
});
