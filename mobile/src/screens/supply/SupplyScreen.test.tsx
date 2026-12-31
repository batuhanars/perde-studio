
import { defaultShopSettings } from '@shared/domain/catalog';
import { AppAlert } from '../../store/alertStore';
import { useAuthStore } from '../../store/authStore';
import { useCatalogStore } from '../../store/catalogStore';
import { useCustomerStore } from '../../store/customerStore';
import { useEditHoldStore } from '../../store/editHoldStore';
import { useMeasurementStore } from '../../store/measurementStore';
import { SupplyScreen } from './SupplyScreen';

// react-test-renderer tip paketi projede yok (yeni paket eklenmez); jest-expo ile gelir.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { act, create } = require('react-test-renderer');

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
  useFocusEffect: () => {},
}));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
// PDF üretimi ve yerli önizleme taklit: akışın kararları sınanır.
const mockShare = jest.fn(async (_sheet: unknown) => {});
const mockPrint = jest.fn(async (_sheet: unknown) => {});
jest.mock('../../documents/exportDocument', () => ({
  ShareUnavailableError: class ShareUnavailableError extends Error {},
  previewSupplierSheet: async () => 'file://foy.pdf',
  shareSupplierSheet: (sheet: unknown) => mockShare(sheet),
  printSupplierSheet: (sheet: unknown) => mockPrint(sheet),
}));
jest.mock('../../components/shared/DocumentPreviewModal', () => ({
  DocumentPreviewModal: (props: { title: string; toolbar?: unknown; onShare: () => void; onPrint: () => void; onClose: () => void }) => {
    const { View, Text, Pressable } = jest.requireActual('react-native');
    return (
      <View>
        <Text>{props.title}</Text>
        {props.toolbar}
        <Pressable accessibilityLabel="Paylaş" onPress={props.onShare} />
        <Pressable accessibilityLabel="Yazdır" onPress={props.onPrint} />
        <Pressable accessibilityLabel="Kapat (önizleme)" onPress={props.onClose} />
      </View>
    );
  },
}));

const ms = () => useMeasurementStore.getState();
let orderId: string;
let tree: ReturnType<typeof create>;

beforeEach(() => {
  jest.useFakeTimers();
  mockPush.mockClear();
  useEditHoldStore.setState({ holders: {} });
  useCatalogStore.setState({ brands: [], fabrics: [], pleatTypes: [], productVariants: [], settings: defaultShopSettings() });
  useCustomerStore.setState({ customers: [{ id: 'c1', name: 'Ayşe Yılmaz', archivedAt: null } as never] });
  useMeasurementStore.setState({ orders: [], orderNumberFloor: 0, selectedOrderId: null, rooms: [], selectedRoomId: null, selectedWindowId: null, historyByRoom: {} });
  orderId = ms().createOrder('c1');
  ms().addOrderItem(orderId, { name: 'Korniş', quantity: 2, unit: 'mt', unitPrice: 50 });
  ms().lockOrder(orderId, '2026-12-20T09:00:00.000Z');
  act(() => {
    tree = create(<SupplyScreen />);
  });
});

afterEach(() => {
  act(() => tree.unmount());
  jest.useRealTimers();
});

type Node = { props: { accessibilityLabel?: string; onPress?: () => void; children?: unknown } };
const find = (label: RegExp): Node[] =>
  tree.root.findAll((node: Node) => label.test(node.props.accessibilityLabel ?? '') && node.props.onPress !== undefined);
const press = (label: RegExp) => act(() => find(label)[0].props.onPress!());
const text = () =>
  tree.root
    .findAll((node: { type: unknown }) => node.type === 'Text')
    .map((node: Node) => [node.props.children].flat().filter((child) => typeof child === 'string').join(''))
    .join('|');

describe('Ürün Takibi ekranı', () => {
  it('seç, "Sipariş verildi" işaretle, Geri Al', () => {
    press(/^Seç: /);
    expect(text()).toContain('1 ürün seçildi');
    press(/^Sipariş verildi$/);
    act(() => jest.runAllTimers());
    expect(ms().orders[0].items[0].supplyStatus).toBe('ordered');
    expect(text()).toContain('1 ürün "Sipariş verildi" olarak işaretlendi');

    press(/^Geri Al$/);
    act(() => jest.runAllTimers());
    expect(ms().orders[0].items[0].supplyStatus).toBe('not_ordered');
    expect(text()).toContain('1 ürün eski durumuna döndü');
  });

  it('tutuşu başkasında olan iş atlanır, söylenir ve seçili kalır', () => {
    useEditHoldStore.setState({ holders: { [orderId]: { name: 'Ali', client: 'panel' } as never } });
    press(/^Seç: /);
    press(/^Mağazada$/);
    act(() => jest.runAllTimers());
    expect(ms().orders[0].items[0].supplyStatus).toBe('not_ordered');
    expect(text()).toContain('işi başka yerde düzenleniyor, 1 ürün değişmedi');
    expect(text()).toContain('1 ürün seçildi');
  });

  it('müşteri adı işin Özet\'ini açar', () => {
    press(/^Özeti aç: /);
    expect(mockPush).toHaveBeenCalledWith(`/orders/${orderId}/summary`);
  });

  it('salt okunur hesapta seçim yok', () => {
    act(() => useAuthStore.setState({ access: { kind: 'readOnly' } as never }));
    expect(find(/tümünü seç$/)).toHaveLength(0);
    act(() => useAuthStore.setState({ access: null as never }));
  });
});

describe('Sipariş Geç (SG3)', () => {
  const layer = (id: string, supplyStatus = 'not_ordered') => ({
    id, type: 'tul', included: true, supplyStatus, supplyOrderedAt: null, addons: [], options: { color: null, gather: null }, width: 200, height: 250,
    pricing: { fabricId: 'f1', variantId: null, pleatTypeId: null, quantity: 5, quantityManual: false, unitPrice: 670 }, note: null,
  });
  const job = (id: string, number: number, lockedAt: string | null, layers: unknown[]) =>
    ({
      id, customerId: 'c1', number, status: 'measuring', orderDate: '2026-10-01T10:00:00.000Z', deliveryDate: null, archivedAt: null, cancelledAt: null, installationOn: null, installationTime: null, completedAt: null, completionKind: null, onHoldAt: null, onHoldNote: null, depositOn: null,
      lockedAt, contract: null, items: [], payments: [],
      rooms: [{ id: `r-${id}`, sortIndex: 0, name: 'Salon', windows: [{ id: `w-${id}`, sortIndex: 0, widthSegments: [], leftHeight: 250, rightHeight: null, productLayers: layers, canvasPosition: { x: 0, y: 0 }, note: null }] }],
    }) as never;

  let alert: jest.SpyInstance;
  const layersOf = (id: string) => ms().orders.find((order) => order.id === id)!.rooms[0].windows[0].productLayers;
  const flush = async () => {
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
  };
  const pressAsync = async (label: RegExp) => {
    press(label);
    await flush();
  };

  beforeEach(() => {
    mockShare.mockClear();
    mockPrint.mockClear();
    alert = jest.spyOn(AppAlert, 'alert').mockImplementation(() => {});
    act(() => {
      useCatalogStore.setState({
        fabrics: [{ id: 'f1', category: 'fabric', brand: 'D8', brandId: null, model: 'Model', color: 'Gold', unit: 'mt', unitPrice: 670, archivedAt: null } as never],
        settings: { ...defaultShopSettings(), shopName: 'Yıldırım Perde' },
      });
      useMeasurementStore.setState({
        orders: [job('tamam', 1, '2026-12-20T09:00:00.000Z', [layer('a')]), job('acik', 2, null, [layer('b', 'ordered')])],
      });
    });
  });

  afterEach(() => alert.mockRestore());

  const answer = (label: string) => act(() => alert.mock.calls[0][2].find((button: { text: string }) => button.text === label).onPress?.());

  it('Paylaş → Evet: föydeki bekleyen satır sipariş verildi olur, Geri Al çalışır', async () => {
    await pressAsync(/^D8: Sipariş Geç$/);
    expect(text()).toContain('Sipariş Föyü · D8');
    expect(text()).not.toContain('föye girmedi');
    await pressAsync(/^Paylaş$/);
    expect(alert).toHaveBeenCalledWith('Föy gönderildi mi?', 'Föyü D8 firmasına gönderdiniz mi?', expect.anything());
    expect(layersOf('tamam')[0].supplyStatus).toBe('not_ordered');
    answer('Evet, sipariş verildi');
    act(() => jest.runAllTimers());
    expect(layersOf('tamam')[0].supplyStatus).toBe('ordered');
    // Önizleme kendiliğinden kapanır.
    expect(text()).not.toContain('Sipariş Föyü · D8');
    expect(text()).toContain('1 ürün "Sipariş verildi" olarak işaretlendi');
    press(/^Geri Al$/);
    act(() => jest.runAllTimers());
    expect(layersOf('tamam')[0].supplyStatus).toBe('not_ordered');
  });

  it('açık işin seçili satırı föye girmez ve söylenir; kapatınca seçim durur', async () => {
    press(/tümünü seç$/);
    await pressAsync(/^D8: Sipariş Geç$/);
    expect(text()).toContain('1 ürün föye girmedi: siparişi onaylanmamış');
    press(/^Kapat \(önizleme\)$/);
    expect(text()).toContain('2 ürün seçildi');
  });

  it('pasif düğmeye dokununca nedeni söylenir', async () => {
    act(() => useMeasurementStore.setState({ orders: [job('acik', 2, null, [layer('b', 'ordered')])] }));
    await pressAsync(/^D8: Sipariş Geç$/);
    expect(alert).toHaveBeenLastCalledWith('Sipariş Geç', 'Hepsinin siparişi verilmiş. Yeniden göndermek için ürün seçin.');
    press(/tümünü seç$/);
    await pressAsync(/^D8: Sipariş Geç$/);
    expect(alert).toHaveBeenLastCalledWith('Sipariş Geç', 'Seçilen ürünlerin siparişi onaylanmamış');
    expect(text()).not.toContain('Sipariş Föyü · D8');
  });

  it('Hayır: önizleme açık, seçim aynen', async () => {
    press(/tümünü seç$/);
    await pressAsync(/^D8: Sipariş Geç$/);
    await pressAsync(/^Paylaş$/);
    answer('Hayır');
    expect(text()).toContain('Sipariş Föyü · D8');
    expect(text()).toContain('2 ürün seçildi');
  });

  it('Evet: yalnız föye giren satırların seçimi kalkar', async () => {
    press(/tümünü seç$/);
    await pressAsync(/^D8: Sipariş Geç$/);
    await pressAsync(/^Paylaş$/);
    answer('Evet, sipariş verildi');
    act(() => jest.runAllTimers());
    expect(text()).not.toContain('Sipariş Föyü · D8');
    // Açık işin seçili satırı föye girmedi, seçili kalır.
    expect(text()).toContain('1 ürün seçildi');
  });

  it('Yazdır ve paylaşım hatasında soru yok', async () => {
    await pressAsync(/^D8: Sipariş Geç$/);
    await pressAsync(/^Yazdır$/);
    expect(mockPrint).toHaveBeenCalledTimes(1);
    expect(alert).not.toHaveBeenCalled();
    mockShare.mockRejectedValueOnce(new Error('paylaşılamadı'));
    jest.spyOn(console, 'warn').mockImplementationOnce(() => {});
    await pressAsync(/^Paylaş$/);
    expect(alert.mock.calls.map((call) => call[0])).not.toContain('Föy gönderildi mi?');
    expect(layersOf('tamam')[0].supplyStatus).toBe('not_ordered');
  });

  it('firma adı boşsa uyarı, önizleme açılmaz', async () => {
    act(() => useCatalogStore.setState({ settings: defaultShopSettings() }));
    await pressAsync(/^D8: Sipariş Geç$/);
    expect(alert.mock.calls[0][0]).toBe('Firma adı eksik');
    expect(text()).not.toContain('Sipariş Föyü · D8');
  });

  it('salt okunur hesapta düğme yok', () => {
    act(() => useAuthStore.setState({ access: { kind: 'readOnly' } as never }));
    expect(find(/Sipariş Geç$/)).toHaveLength(0);
    act(() => useAuthStore.setState({ access: null as never }));
  });
});
