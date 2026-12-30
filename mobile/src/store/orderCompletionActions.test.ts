import { setEditBlockedOrders } from './editHoldGate';
import { useMeasurementStore } from './measurementStore';
import { setReadOnlyMode } from './writeGate';

const AT = '2026-12-10T09:00:00.000Z';
const ms = () => useMeasurementStore.getState();
const order = () => ms().orders[0];
let id: string;

beforeEach(() => {
  setReadOnlyMode(false);
  setEditBlockedOrders([]);
  useMeasurementStore.setState({ orders: [], orderNumberFloor: 0, selectedOrderId: null, rooms: [], selectedRoomId: null });
  id = ms().createOrder('c1');
});
afterAll(() => setReadOnlyMode(false));

it('tamamlama açık işi aynı anda onaylar; geri alma onayı ve montaj gününü bırakır', () => {
  ms().setInstallationDay(id, '2026-12-10', null);
  ms().completeOrder(id, AT, 'installed');
  expect(order()).toMatchObject({ lockedAt: AT, completedAt: AT, completionKind: 'installed' });

  ms().reopenCompletion(id);
  expect(order()).toMatchObject({ lockedAt: AT, completedAt: null, completionKind: null, installationOn: '2026-12-10' });
});

it('onaylanmış işte montaj günü yazılır ve kaldırılır', () => {
  ms().lockOrder(id, AT);
  ms().setInstallationDay(id, '2026-12-20', null);
  expect(order().installationOn).toBe('2026-12-20');
  ms().setInstallationDay(id, null, null);
  expect(order().installationOn).toBeNull();
});

it.each([
  ['iptal', () => ms().cancelOrder(id, AT)],
  ['arşivli', () => ms().archiveOrders([id], AT)],
  ['tutuşu başkasında', () => setEditBlockedOrders([id])],
  ['salt okunur hesap', () => setReadOnlyMode(true)],
])('%s işte yazılmaz', (_name, block) => {
  block();
  const before = order();
  ms().setInstallationDay(id, '2026-12-20', null);
  ms().completeOrder(id, AT, 'delivered');
  expect(order()).toBe(before);
});
