import { useCustomerStore } from '../../../store/customerStore';
import { useMeasurementStore } from '../../../store/measurementStore';

export const SAMPLE_CUSTOMER_NAME = 'Örnek Müşteri';

/**
 * Deneme girişinin örnek siparişi (Telefon T0 §2). İlk açılışta kurulur, sonra aynı sipariş seçilir: girilen
 * ölçüler yerinde kalır. Ürünler sekmesi olmadığı için ikinci pencere ürünlü doğar. T2'de silinir.
 */
export function ensureSampleOrder(placementBoxDp: number): void {
  const customer = useCustomerStore.getState().customers.find((c) => c.name === SAMPLE_CUSTOMER_NAME && c.archivedAt === null);
  const existing = customer && useMeasurementStore.getState().orders.find((o) => o.customerId === customer.id && o.archivedAt === null);
  if (existing !== undefined) {
    useMeasurementStore.getState().selectOrder(existing.id);
    return;
  }

  const customerId =
    customer?.id ?? useCustomerStore.getState().addCustomer({ name: SAMPLE_CUSTOMER_NAME, phone: '0500 000 00 00', address: '' });
  if (customerId === null) return;

  const store = useMeasurementStore.getState;
  store().createOrder(customerId);
  const roomId = store().addRoom();
  if (roomId === null) return;
  store().renameRoom(roomId, 'Salon');
  store().addWindow(placementBoxDp);
  store().addWindow(placementBoxDp);
  const windowId = store().selectedWindowId;
  if (windowId !== null) {
    store().addTul(windowId);
    store().addFonPair(windowId);
  }
  // Örnek veri ustanın işlemi değil: "Geri Al" boş başlar.
  useMeasurementStore.setState({ historyByRoom: {}, selectedWindowId: null });
}
