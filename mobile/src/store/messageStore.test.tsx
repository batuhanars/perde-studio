import tr from '../../../panel/src/locales/tr.json';
import { MessageHost } from '../components/shared/MessageHost';
import { MESSAGES, ORDER_MESSAGES } from '../lib/messages';
import { withCustomerMessage, withOrderMessage } from './actionMessages';
import { useCustomerStore } from './customerStore';
import { useMeasurementStore } from './measurementStore';
import { MESSAGE_MS, showMessage, useMessageStore } from './messageStore';

jest.mock('../components/ui/Icon', () => ({ MaterialIcons: () => null }));
jest.mock('expo-sqlite/kv-store', () => ({ __esModule: true, default: { getItemSync: () => null, setItemSync: () => {}, removeItemSync: () => {} } }));

// react-test-renderer tip paketi projede yok; jest-expo ile gelir.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { act, create } = require('react-test-renderer');

const shown = () => useMessageStore.getState().message?.text ?? null;

beforeEach(() => {
  jest.useFakeTimers();
  useMessageStore.getState().hide();
});
afterEach(() => jest.useRealTimers());

it('süresi dolunca kaybolur', () => {
  showMessage('Kapora kaydedildi.');
  jest.advanceTimersByTime(MESSAGE_MS - 1);
  expect(shown()).toBe('Kapora kaydedildi.');
  jest.advanceTimersByTime(1);
  expect(shown()).toBeNull();
});

it('yenisi öncekinin yerine geçer ve süre baştan başlar', () => {
  showMessage('Ödeme eklendi.');
  jest.advanceTimersByTime(MESSAGE_MS - 100);
  showMessage('Ödeme silindi.');
  jest.advanceTimersByTime(MESSAGE_MS - 100);
  expect(shown()).toBe('Ödeme silindi.');
  jest.advanceTimersByTime(100);
  expect(shown()).toBeNull();
});

it('dokununca kapanır', () => {
  let tree: any;
  act(() => {
    tree = create(<MessageHost />);
  });
  act(() => showMessage('Marka silindi.'));
  const toast = tree.root.findAll((node: any) => node.props.accessibilityLabel === 'Marka silindi.' && typeof node.props.onPress === 'function')[0];
  act(() => toast.props.onPress());
  expect(shown()).toBeNull();
  expect(tree.toJSON()).toBeNull();
  act(() => tree.unmount());
});

it('mesaj yalnız kayıt değişince çıkar', () => {
  useCustomerStore.setState({ customers: [] });
  const add = () => useCustomerStore.getState().addCustomer({ name: 'Ayşe Örnek', phone: '0500 000 00 00', address: '' });
  const id = withCustomerMessage(MESSAGES.customerAdded, add) as string;
  expect(shown()).toBe('Müşteri eklendi.');

  useMessageStore.getState().hide();
  const same = () => useCustomerStore.getState().updateCustomer(id, { name: 'Ayşe Örnek', phone: '0500 000 00 00', address: '' });
  expect(withCustomerMessage(MESSAGES.customerSaved, same)).toBe(true);
  expect(shown()).toBeNull();
});

it('reddedilen ya da değiştirmeyen iş eyleminde mesaj çıkmaz; işin numarası yazılır', () => {
  const store = () => useMeasurementStore.getState();
  const orderId = store().createOrder('c1');
  const number = `#${store().orders.find((order) => order.id === orderId)!.number}`;

  store().cancelOrder(orderId, '2026-12-30T09:00:00.000Z');
  withOrderMessage(orderId, MESSAGES.depositSaved, () => store().setOrderDeposit(orderId, 500)); // iptal iş salt okunur
  expect(shown()).toBeNull();

  withOrderMessage(orderId, ORDER_MESSAGES.orderUncancelled, () => store().uncancelOrder(orderId));
  expect(shown()).toBe(`İş ${number} iptali geri alındı.`);

  useMessageStore.getState().hide();
  withOrderMessage(orderId, MESSAGES.orderResumed, () => store().resumeOrder(orderId)); // beklemede değil
  expect(shown()).toBeNull();

  withOrderMessage(orderId, ORDER_MESSAGES.orderDeleted, () => store().deleteOrder(orderId));
  expect(shown()).toBe(`İş ${number} silindi.`);
});

it('sözler panelin metinleriyle aynı', () => {
  const feedback: Record<string, string> = tr.feedback;
  const form: Record<string, string> = tr.calendar.form;
  const calendar: Record<string, string> = {
    calendarAdded: form.added,
    calendarSaved: form.saved,
    calendarDone: form.doneSaved,
    calendarUndone: form.undoneSaved,
    calendarDeleted: form.deleted,
  };
  for (const [key, text] of Object.entries(MESSAGES)) expect([key, text]).toEqual([key, calendar[key] ?? feedback[key]]);
  for (const [key, text] of Object.entries(ORDER_MESSAGES)) expect([key, text('{number}')]).toEqual([key, feedback[key]]);
});
