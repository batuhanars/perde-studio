
import { AppAlert } from '../../../store/alertStore';
import { useCustomerStore } from '../../../store/customerStore';
import { useMeasurementStore } from '../../../store/measurementStore';
import { setReadOnlyMode } from '../../../store/writeGate';
import { confirmNewJob, startJob, startJobForNewCustomer } from './newJob';

type Button = { text?: string; onPress?: () => void };

const customer = { id: 'c1', name: 'Deneme Müşteri', phone: '0500 000 00 00' };
let buttons: readonly Button[] = [];
const press = (text: string) => buttons.find((button) => button.text === text)?.onPress?.();
const orders = () => useMeasurementStore.getState().orders;

beforeEach(() => {
  setReadOnlyMode(false);
  useCustomerStore.setState({ customers: [] });
  useMeasurementStore.setState({ orders: [], orderNumberFloor: 0, selectedOrderId: null, rooms: [], selectedRoomId: null });
  jest.spyOn(AppAlert, 'alert').mockImplementation((_title, _message, shown) => {
    buttons = shown ?? [];
  });
});

afterEach(() => jest.restoreAllMocks());
afterAll(() => setReadOnlyMode(false));

describe('Yeni İş', () => {
  it('onaydan vazgeçilirse iş açılmaz', () => {
    const opened = jest.fn();
    confirmNewJob(customer, opened);
    press('Vazgeç');

    expect(orders()).toEqual([]);
    expect(opened).not.toHaveBeenCalled();
  });

  it('onaylanırsa müşteriye tek iş açılır', () => {
    const opened = jest.fn();
    confirmNewJob(customer, opened);
    expect(orders()).toEqual([]);
    press('İş Aç');

    expect(orders()).toHaveLength(1);
    expect(orders()[0].customerId).toBe('c1');
    expect(opened).toHaveBeenCalledWith(orders()[0].id);
  });

  it('yeni müşteriyle birlikte iş açılır; eksik bilgide ne müşteri ne iş oluşur', () => {
    expect(startJobForNewCustomer({ name: 'Deneme', phone: '  ', address: '' })).toBeNull();
    expect(useCustomerStore.getState().customers).toEqual([]);
    expect(orders()).toEqual([]);

    const id = startJobForNewCustomer({ name: 'Deneme', phone: '0500 000 00 00', address: '' });
    expect(orders().map((order) => order.id)).toEqual([id]);
    expect(orders()[0].customerId).toBe(useCustomerStore.getState().customers[0].id);
  });

  it('salt okunur hesapta iş açılmaz', () => {
    setReadOnlyMode(true);
    expect(startJob('c1')).toBeNull();
    expect(orders()).toEqual([]);
  });
});
