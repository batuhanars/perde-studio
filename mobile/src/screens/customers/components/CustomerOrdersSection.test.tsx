import { newOrder, type Order } from '@shared/domain/order';
import { CustomerOrdersSection } from './CustomerOrdersSection';

// react-test-renderer tip paketi projede yok (yeni paket eklenmez); jest-expo ile gelir.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { act, create } = require('react-test-renderer');

jest.mock('./OrderTable', () => ({
  OrderTable: ({ orders }: { orders: { number: number }[] }) => {
    const { Text } = jest.requireActual('react-native');
    return <Text>{`liste:${orders.map((order) => order.number).join(',')}`}</Text>;
  },
}));

const jobs = (count: number): Order[] =>
  Array.from({ length: count }, (_, index) => newOrder({ id: `o${index + 1}`, customerId: 'c1', number: index + 1, orderDate: '2026-12-05T12:00:00' }));

const section = (orders: Order[]) => (
  <CustomerOrdersSection orders={orders} onPressOrder={() => {}} onAddOrder={() => {}} onArchiveOrder={() => {}} onDeleteOrder={() => {}} />
);

describe('CustomerOrdersSection süzme', () => {
  let tree: ReturnType<typeof create>;
  const update = (count: number) => act(() => tree.update(section(jobs(count))));
  const texts = (): string[] =>
    tree.root.findAll((node: { type: unknown }) => node.type === 'Text').map((node: { props: { children: unknown } }) => String(node.props.children));
  const inputs = () => tree.root.findAll((node: { type: unknown }) => node.type === 'TextInput');
  const type = (value: string) => act(() => inputs()[0].props.onChangeText(value));

  beforeEach(() => act(() => {
    tree = create(section(jobs(6)));
  }));
  afterEach(() => act(() => tree.unmount()));

  it('5 işte arama kutusu yok', () => {
    update(5);
    expect(inputs()).toHaveLength(0);
  });

  it('süzünce başlık "n / toplam", sonuç yoksa metin', () => {
    type('3');
    expect(texts()).toContain('İŞLER · 1 / 6');
    expect(texts()).toContain('liste:3');
    type('99');
    expect(texts()).toContain('Bu aramayla eşleşen iş yok.');
    expect(inputs()).toHaveLength(1);
  });

  it('5 işe inince süzme sıfırlanır; yeniden 6 olunca kutu boş', () => {
    type('3');
    update(5);
    expect(texts()).toContain('İŞLER · 5');
    expect(texts()).toContain('liste:1,2,3,4,5');
    update(6);
    expect(inputs()[0].props.value).toBe('');
    expect(texts()).toContain('İŞLER · 6');
  });
});
