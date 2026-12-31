import type { Fabric } from '@shared/domain/catalog';
import type { Order } from '@shared/domain/order';
import { useCatalogStore } from '../../../store/catalogStore';
import { useMeasurementStore } from '../../../store/measurementStore';
import { setReadOnlyMode } from '../../../store/writeGate';
import { PhoneMeasureScreen } from './PhoneMeasureScreen';

// react-test-renderer tip paketi projede yok (yeni paket eklenmez); jest-expo ile gelir.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { act, create } = require('react-test-renderer');

jest.mock('expo-router', () => ({
  useRouter: () => ({ back: jest.fn(), replace: jest.fn(), canGoBack: () => true }),
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  useFocusEffect: (effect: () => void) => require('react').useEffect(effect, [effect]),
}));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
// Skia jest'te yüklenmez; renk penceresi bu testlerin konusu değil.
jest.mock('../../../components/shared/ColorPickerModal', () => ({ ColorPickerModal: () => null }));
jest.mock('../../../components/ui/Icon', () => ({ MaterialIcons: () => null }));

interface Node {
  props: Record<string, unknown>;
  children: (Node | string)[];
}

const ms = () => useMeasurementStore.getState();
const layers = (room = 0) => ms().rooms[room].windows[0].productLayers;
let tree: ReturnType<typeof create>;

const textOf = (node: Node | string): string => (typeof node === 'string' ? node : node.children.map(textOf).join(''));
const screenText = () => textOf(tree.root);
const buttons = (label: string): Node[] =>
  tree.root.findAll(
    (node: Node) => typeof node.props.onPress === 'function' && (node.props.accessibilityLabel === label || textOf(node) === label)
  );
function press(label: string): void {
  const [button] = buttons(label);
  if (button === undefined) throw new Error(`Düğme yok: ${label}\n${screenText()}`);
  act(() => (button.props.onPress as () => void)());
}
const type = (text: string) => [...text].forEach((key) => press(key));
const expanded = (title: string) => (buttons(title)[0].props.accessibilityState as { expanded: boolean }).expanded;

const fabric = (id: string, category: Fabric['category'], unit: Fabric['unit'], unitPrice: number): Fabric => ({
  id,
  category,
  brand: 'Marka',
  brandId: null,
  model: id,
  color: null,
  unit,
  unitPrice,
  priceUpdatedAt: null,
  lastUsedAt: null,
  createdAt: '2026-12-01T00:00:00.000Z',
  archivedAt: null,
});

/** Ölçüleri girilmiş tek pencereli oda ve ölçü ekranı. */
function open(): void {
  const { windowId } = ms().addNamedRoom('Salon', 1000)!;
  const win = ms().rooms[0].windows[0];
  win.widthSegments.forEach((segment) => ms().setSegmentWidth(windowId, segment.id, 100));
  ms().setWindowHeight(windowId, 'left', 260);
  ms().setWindowHeight(windowId, 'right', 260);
  render();
}

function render(): void {
  const order: Order = ms().orders[0];
  act(() => {
    tree = create(<PhoneMeasureScreen order={order} />);
  });
}

function addFromChip(label: string): void {
  press('+ Ürün');
  press(label);
}

beforeEach(() => {
  jest.useFakeTimers();
  setReadOnlyMode(false);
  useMeasurementStore.setState({ orders: [], orderNumberFloor: 0, selectedOrderId: null, rooms: [], selectedRoomId: null, selectedWindowId: null, historyByRoom: {} });
  useCatalogStore.setState({
    fabrics: [fabric('Keten', 'fabric', 'mt', 200), fabric('Stor1', 'mechanical', 'm2', 900)],
    pleatTypes: [{ id: 'p1', sortIndex: 0, name: 'Sık', ratio: 3, archivedAt: null }],
  });
  ms().createOrder('c1');
});

afterEach(() => {
  act(() => tree.unmount());
  jest.useRealTimers();
});
afterAll(() => setReadOnlyMode(false));

it('çip ürünü ekler ve sayfasını açar; Tamam ile kartta satırı görünür', () => {
  open();
  addFromChip('Tül');

  expect(layers().map((layer) => layer.type)).toEqual(['tul']);
  expect(screenText()).toContain('Salon, Pencere 1');
  press('Tamam');
  expect(screenText()).toContain('Perdeler (1)');
});

it('kumaş seçince tülde pile, storda fiyat bölümü açılır', () => {
  open();
  addFromChip('Tül');
  press('Kumaş');
  press('Marka, Keten');
  expect(layers()[0].pricing.fabricId).toBe('Keten');
  expect(expanded('Pile')).toBe(true);
  press('Sık ×3');
  expect(expanded('Fiyat')).toBe(true);
  press('Tamam');

  addFromChip('Stor');
  press('Model');
  press('Marka, Stor1');
  expect(expanded('Fiyat')).toBe(true);
});

it('miktar elle yazılır ve önerilene döner', () => {
  open();
  addFromChip('Stor');
  press('Model');
  press('Marka, Stor1');
  press('Ölçü');
  press('Cam: 100 × 260');
  press('Fiyat');
  const suggested = layers()[0].pricing.quantity;
  expect(suggested).toBe(2.6);

  press('Miktar (m²): 2,60');
  type('12,5');
  press('Kapat');
  expect(layers()[0].pricing).toMatchObject({ quantity: 12.5, quantityManual: true });

  const reset = tree.root.findAll((node: Node) => typeof node.props.onPress === 'function' && textOf(node).startsWith('Önerilene dön'));
  act(() => (reset[0].props.onPress as () => void)());
  expect(layers()[0].pricing).toMatchObject({ quantity: suggested, quantityManual: false });
});

it('diğerlerine uygular ve Geri Al döndürür', () => {
  const { windowId } = ms().addNamedRoom('Mutfak', 1000)!;
  ms().addQuickProduct(windowId, 'stor');
  open();
  addFromChip('Stor');
  press('Model');
  press('Marka, Stor1');

  press('Diğer 1 ürüne de uygula');
  expect(layers(0)[0].pricing.unitPrice).toBe(900);
  expect(screenText()).toContain('1 ürüne uygulandı');
  press('Geri Al');
  expect(layers(0)[0].pricing.unitPrice).toBeNull();
  expect(layers(1)[0].pricing.unitPrice).toBe(900);
});

it('silince pencereye döner ve Geri Al ürünü getirir', () => {
  open();
  addFromChip('Tül');
  press('Tül, sil');

  expect(layers()).toEqual([]);
  press('Geri Al');
  expect(layers()).toHaveLength(1);
});

it('salt okunurda sayfa açılır, yazılamaz', () => {
  const { windowId } = ms().addNamedRoom('Salon', 1000)!;
  ms().addQuickProduct(windowId, 'stor');
  const before = ms().rooms;
  setReadOnlyMode(true);
  useMeasurementStore.setState({ orders: ms().orders.map((order) => ({ ...order, lockedAt: '2026-12-01T10:00:00.000Z' })) });
  render();

  expect(buttons('+ Ürün')).toEqual([]);
  press('Stor 1');
  expect(screenText()).toContain('Tutar');
  expect(buttons('Stor 1, sil')).toEqual([]);
  press('Model');
  expect(buttons('Yeni kayıt ekle')).toEqual([]);
  expect(ms().rooms).toEqual(before);
});

const write = (label: string, value: string) => {
  const [input] = tree.root.findAll((node: Node) => node.props.accessibilityLabel === label && typeof node.props.onChangeText === 'function');
  act(() => (input.props.onChangeText as (text: string) => void)(value));
};

it('pile türü yokken üründen eklenir ve seçilir; pay girilince miktar hesaplanır', () => {
  useCatalogStore.setState((state) => ({ pleatTypes: [], settings: { ...state.settings, fabricAllowanceCm: null } }));
  open();
  addFromChip('Tül');
  press('Kumaş');
  press('Marka, Keten');
  expect(screenText()).not.toContain('Ayarlar');

  press('Pile Türü Ekle');
  write('Ad', 'Seyrek');
  write('Katsayı', '2,5');
  press('Kaydet');
  const pleat = useCatalogStore.getState().pleatTypes[0];
  expect(layers()[0].pricing.pleatTypeId).toBe(pleat.id);
  expect(expanded('Fiyat')).toBe(true);
  expect(screenText()).toContain('Kumaş payı girilmemiş, bu yüzden miktar hesaplanamıyor.');

  press('Kumaş Payını Gir');
  write('Kesimde eklenen pay (cm)', '0');
  press('Kaydet');
  expect(useCatalogStore.getState().settings.fabricAllowanceCm).toBe(0);
  expect(layers()[0].pricing.quantity).toBe(7.5); // 300 cm × 2,5 + 0
  expect(screenText()).not.toContain('Kumaş payı girilmemiş');
});

it('jaluzi türü üründen eklenir ve seçilir', () => {
  useCatalogStore.setState((state) => ({ fabrics: [...state.fabrics, fabric('J1', 'mechanical', 'm2', 700)], productVariants: [] }));
  open();
  addFromChip('Jaluzi');
  press('Tür');
  press('Tür Ekle');
  write('Tür adı', 'Ahşap');
  press('Kaydet');
  expect(layers()[0].pricing.variantId).toBe(useCatalogStore.getState().productVariants[0].id);
});
