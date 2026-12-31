
import type { Order } from '@shared/domain/order';
import { AppAlert } from '../../../store/alertStore';
import { useAuthStore } from '../../../store/authStore';
import { useCatalogStore } from '../../../store/catalogStore';
import { useCustomerStore } from '../../../store/customerStore';
import { useEditHoldStore } from '../../../store/editHoldStore';
import { useMeasurementStore } from '../../../store/measurementStore';
import { setReadOnlyMode } from '../../../store/writeGate';
import { CONTRACT_CLAUSES_MISSING, JobDocuments } from '../job/JobDocuments';
import { PhoneContractScreen } from './PhoneContractScreen';

// react-test-renderer tip paketi projede yok (yeni paket eklenmez); jest-expo ile gelir.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { act, create } = require('react-test-renderer');

const mockRouter = { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true };
jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  useFocusEffect: (effect: () => void) => require('react').useEffect(effect, [effect]),
}));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('../../../components/ui/Icon', () => ({ MaterialIcons: () => null }));
jest.mock('@shopify/react-native-skia', () => {
  const path = () => ({ moveTo: () => {}, lineTo: () => {}, copy: () => null });
  return { Skia: { Path: { Make: path, MakeFromSVGString: () => null } }, Canvas: () => null, Group: () => null, Path: () => null };
});
jest.mock('../../../components/shared/DocumentPreviewModal', () => ({ DocumentPreviewModal: () => null }));
jest.mock('../../../documents/exportDocument', () => ({
  previewContractDocument: jest.fn(),
  shareContractDocument: jest.fn(),
  printContractDocument: jest.fn(),
}));

interface Node {
  props: Record<string, unknown>;
  children: (Node | string)[];
}

const ms = () => useMeasurementStore.getState();
const job = (): Order => ms().orders[0];
let tree: ReturnType<typeof create>;

const textOf = (node: Node | string): string => (typeof node === 'string' ? node : node.children.map(textOf).join(''));
const screenText = () => textOf(tree.root);
const buttons = (label: string): Node[] =>
  tree.root.findAll(
    (node: Node) => typeof node.props.onPress === 'function' && (node.props.accessibilityLabel === label || textOf(node) === label),
  );
function press(label: string): void {
  const [button] = buttons(label);
  if (button === undefined) throw new Error(`düğme yok: ${label}`);
  act(() => (button.props.onPress as () => void)());
}
const disabled = (label: string) => buttons(label)[0].props.disabled === true;
const field = (label: string): Node =>
  tree.root.find((node: Node) => node.props.accessibilityLabel === label && typeof node.props.onChangeText === 'function');
const boxes = (label: string): Node[] => tree.root.findAll((node: Node) => node.props.accessibilityLabel === label);

/** İmza alanını ölçer ve üstüne yatay bir çizgi atar. */
async function draw(): Promise<void> {
  const area = tree.root.find((node: Node) => node.props.accessibilityLabel === 'İmza alanı' && typeof node.props.onLayout === 'function');
  act(() => (area.props.onLayout as (e: unknown) => void)({ nativeEvent: { layout: { width: 320, height: 180 } } }));
  const touch = () => area.findAll((node: Node) => typeof node.props.onResponderGrant === 'function')[0];
  const event = (x: number, time: number) => ({
    persist: () => {},
    nativeEvent: { locationX: x, locationY: 90, touches: [] },
    touchHistory: {
      numberActiveTouches: 1,
      indexOfSingleActiveTouch: 0,
      mostRecentTimeStamp: time,
      touchBank: [{ touchActive: true, currentTimeStamp: time, currentPageX: x, currentPageY: 90, previousPageX: x, previousPageY: 90 }],
    },
  });
  act(() => (touch().props.onResponderGrant as (e: unknown) => void)(event(10, 1)));
  act(() => (touch().props.onResponderMove as (e: unknown) => void)(event(200, 2)));
  await act(() => new Promise((resolve) => setTimeout(resolve, 40)));
}

function Screen() {
  const order = useMeasurementStore((state) => state.orders[0]);
  return <PhoneContractScreen order={order} />;
}
function Documents() {
  const order = useMeasurementStore((state) => state.orders[0]);
  return <JobDocuments order={order} onOpen={() => {}} />;
}
const render = (element = <Screen />) => act(() => void (tree = create(element)));

beforeEach(() => {
  setReadOnlyMode(false);
  useAuthStore.setState({ access: null });
  useEditHoldStore.setState({ holders: {} });
  useMeasurementStore.setState({ orders: [], orderNumberFloor: 0, selectedOrderId: null, rooms: [], selectedRoomId: null, selectedWindowId: null, historyByRoom: {} });
  useCustomerStore.setState({ customers: [] });
  useCatalogStore.setState((state) => ({ contractClauses: [], settings: { ...state.settings, shopName: 'Deneme Perde' } }));
  const customerId = useCustomerStore.getState().addCustomer({ name: 'Ayşe Yılmaz', phone: '05321234567', address: '' })!;
  ms().createOrder(customerId);
  ms().addOrderItem(job().id, { name: 'Korniş', quantity: 2, unit: 'mt', unitPrice: 50 });
  ms().lockOrder(job().id, '2026-12-02T09:00:00.000Z');
  jest.spyOn(AppAlert, 'alert').mockImplementation(() => {});
  mockRouter.push.mockClear();
});
afterEach(async () => {
  await act(async () => tree.unmount());
  jest.restoreAllMocks();
});
afterAll(() => setReadOnlyMode(false));

const addClause = () => useCatalogStore.getState().addContractClause('Teslim süresi on beş gündür.');

describe('Belgeler satırı', () => {
  it('madde yoksa madde penceresi açılır; madde girilince sözleşmeye geçilir', () => {
    render(<Documents />);
    expect(screenText()).toContain('İmza bekleniyor');
    press('Sözleşme');
    expect(mockRouter.push).not.toHaveBeenCalled();
    expect(buttons('Sözleşmeye Geç')).toHaveLength(0);

    press('Madde Ekle');
    act(() => (field('Madde 1').props.onChangeText as (text: string) => void)('Ölçüye göre üretilir.'));
    press('Kaydet');
    expect(useCatalogStore.getState().contractClauses.map((clause) => clause.text)).toEqual(['Ölçüye göre üretilir.']);
    press('Sözleşmeye Geç');
    expect(mockRouter.push).toHaveBeenCalledWith(`/orders/${job().id}/contract`);
  });

  it('salt okunur hesapta madde yoksa yalnız bilgi verir', () => {
    useAuthStore.setState({ access: { kind: 'readOnly' } as never });
    render(<Documents />);
    press('Sözleşme');
    expect(buttons('Madde Ekle')).toHaveLength(0);
    expect(AppAlert.alert).toHaveBeenCalledWith(CONTRACT_CLAUSES_MISSING);
  });

  it('madde varsa sözleşme ekranına gider', () => {
    addClause();
    render(<Documents />);
    press('Sözleşme');
    expect(mockRouter.push).toHaveBeenCalledWith(`/orders/${job().id}/contract`);
  });

  it('iş tamamlanmamışsa ya da firma adı yoksa satır yoktur', () => {
    useCatalogStore.setState((state) => ({ settings: { ...state.settings, shopName: null } }));
    render(<Documents />);
    expect(buttons('Sözleşme')).toEqual([]);
    act(() => useCatalogStore.setState((state) => ({ settings: { ...state.settings, shopName: 'Deneme Perde' } })));
    act(() => ms().unlockOrder(job().id));
    expect(buttons('Sözleşme')).toEqual([]);
  });

  it('imza tamamsa satır İmzalı Sözleşme olur ve madde silinse de açılır', async () => {
    addClause();
    render();
    press('İmzala');
    await draw();
    press('Devam');
    await draw();
    press('Bitir');
    act(() => tree.unmount());
    act(() => useCatalogStore.setState({ contractClauses: [] }));
    render(<Documents />);
    press('İmzalı Sözleşme');
    expect(mockRouter.push).toHaveBeenCalledWith(`/orders/${job().id}/contract`);
  });
});

it('arşivdeki işte sözleşme ekranına gidilmez; yalnız imzalı belge satırı kalır', () => {
  addClause();
  act(() => useMeasurementStore.setState((state) => ({ orders: state.orders.map((order) => ({ ...order, archivedAt: '2026-12-10T09:00:00.000Z' })) })));
  render(<Documents />);
  expect(buttons('Sözleşme')).toEqual([]);
  expect(buttons('İmzalı Sözleşme')).toEqual([]);
});

describe('Telefonda imza', () => {
  beforeEach(addClause);

  it('önce satıcı (1/2), sonra temiz alanla müşteri (2/2); her adım kaydedilir', async () => {
    render();
    press('İmzala');
    expect(screenText()).toContain('Satıcı İmzası');
    expect(screenText()).toContain('1/2');
    expect(screenText()).not.toContain('Telefonu müşteriye verin');
    expect(disabled('Devam')).toBe(true);
    await draw();
    press('Devam');

    expect(job().contract?.sellerSignature).not.toBeNull();
    expect(job().contract?.customerSignature).toBeNull();
    expect(screenText()).toContain('Müşteri İmzası');
    expect(screenText()).toContain('2/2');
    expect(screenText()).toContain('Telefonu müşteriye verin');
    expect(disabled('Bitir')).toBe(true);
    await draw();
    press('Bitir');

    expect(job().contract?.customerSignature).not.toBeNull();
    expect(screenText()).not.toContain('2/2');
    expect(buttons('Paylaş')).not.toEqual([]);
    expect(buttons('Önizle')).not.toEqual([]);
    expect(buttons('Yazdır')).not.toEqual([]);
    expect(buttons('İmzala')).toEqual([]);
  });

  it('ikinci adımda vazgeçilince satıcı imzası kalır; eksik imza tek adımdır', async () => {
    render();
    press('İmzala');
    await draw();
    press('Devam');
    press('Kapat');

    expect(job().contract?.sellerSignature).not.toBeNull();
    expect(screenText()).toContain('Satıcı imzaladı, müşteri imzası bekleniyor');
    press('Müşteri İmzası Al');
    expect(screenText()).not.toContain('1/2');
    expect(screenText()).not.toContain('2/2');
    expect(screenText()).not.toContain('Telefonu müşteriye verin');
    await draw();
    press('Bitir');
    expect(job().contract?.customerSignature).not.toBeNull();
  });

  it('imzalı kutuya dokununca o taraf tek adımda yenilenir', async () => {
    render();
    press('İmzala');
    await draw();
    press('Devam');
    press('Kapat');
    const first = job().contract!.sellerSignature;

    press('Satıcı imza kutusu');
    expect(screenText()).not.toContain('1/2');
    await draw();
    press('Bitir');
    expect(job().contract!.sellerSignature).not.toBe(first);
    expect(job().contract!.customerSignature).toBeNull();
  });

  it('yarım kimlik numarasında Bitir pasif', async () => {
    render();
    press('Alıcı imza kutusu');
    await draw();
    act(() => (field('T.C. Kimlik No (isteğe bağlı)').props.onChangeText as (v: string) => void)('123'));
    expect(disabled('Bitir')).toBe(true);
    act(() => (field('T.C. Kimlik No (isteğe bağlı)').props.onChangeText as (v: string) => void)('12345678901'));
    expect(disabled('Bitir')).toBe(false);
  });

  it('ödeme şartları imzadan önce yazılır, ilk imzadan sonra salt okunur', async () => {
    render();
    act(() => (field('Ödeme Şartları').props.onChangeText as (v: string) => void)('Kapora peşin'));
    press('İmzala');
    expect(job().paymentTerms).toBe('Kapora peşin');
    await draw();
    press('Devam');
    press('Kapat');
    expect(job().contract?.snapshot.document.paymentTerms).toBe('Kapora peşin');
    expect(field('Ödeme Şartları').props.editable).toBe(false);
  });

  it.each([
    ['salt okunur hesap', () => (setReadOnlyMode(true), useAuthStore.setState({ access: { kind: 'readOnly' } as never }))],
    ['başkası düzenliyor', () => useEditHoldStore.setState({ holders: { [job().id]: { name: 'Ali', client: 'panel' } as never } })],
    ['iptal edilmiş iş', () => ms().cancelOrder(job().id, '2026-12-03T09:00:00.000Z')],
  ])('%s: imza ve ödeme şartları düğmesi yoktur', (_name, block) => {
    block();
    render();
    expect(buttons('İmzala')).toEqual([]);
    expect(field('Ödeme Şartları').props.editable).toBe(false);
    expect(boxes('Satıcı imza kutusu').some((node) => typeof node.props.onPress === 'function')).toBe(false);
    expect(screenText()).toContain('Teslim süresi on beş gündür.');
  });
});
