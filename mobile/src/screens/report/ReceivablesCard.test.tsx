// react-test-renderer tip paketi projede yok (yeni paket eklenmez); jest-expo ile gelir.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { act, create } = require('react-test-renderer');

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock('@shared/domain/accounting', () => ({
  ...jest.requireActual('@shared/domain/accounting'),
  receivables: jest.fn(),
}));

import { receivables } from '@shared/domain/accounting';
import { ReceivablesCard } from './ReceivablesCard';

let renderer: any;
afterEach(() => act(() => renderer?.unmount()));

function render(count: number) {
  const customers = Array.from({ length: count }, (_, index) => ({
    customerId: `c${index + 1}`,
    customerName: `Müşteri ${index + 1}`,
    total: 1000 * (index + 1),
    jobs: [{ orderId: `o${index + 1}`, number: index + 1, remaining: 1000 * (index + 1), waitingDays: index }],
  }));
  (receivables as jest.Mock).mockReturnValue({ orderCount: count, customers });
  act(() => {
    renderer = create(<ReceivablesCard today="2026-12-29" />);
  });
}
const text = () => JSON.stringify(renderer.toJSON());

describe('ReceivablesCard', () => {
  it('kalanı olan iş yoksa boş durum yazar', () => {
    render(0);
    expect(text()).toContain('Bekleyen ödeme yok.');
  });

  it('ilk beş satırı gösterir, Tümünü Göster hepsini açar', () => {
    render(7);
    expect(text()).toContain('Müşteri 7');
    expect(text()).not.toContain('Müşteri 1"');
    expect(text()).toContain('Tümünü Göster (7)');
    act(() => {
      renderer.root
        .findAll((node: any) => node.props.accessibilityRole === 'button' && node.props.onPress && !node.props.accessibilityLabel)[0]
        .props.onPress();
    });
    expect(text()).toContain('Müşteri 1"');
    expect(text()).toContain('Daha Az Göster');
  });

  it('satıra dokununca işin özeti açılır', () => {
    render(1);
    act(() => {
      renderer.root
        .findAll((node: any) => node.props.accessibilityLabel?.startsWith('Müşteri 1, kalan') && node.props.onPress)[0]
        .props.onPress();
    });
    expect(mockPush).toHaveBeenCalledWith('/orders/o1/summary');
  });
});
