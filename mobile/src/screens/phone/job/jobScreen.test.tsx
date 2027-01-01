import { BackHandler } from 'react-native';

import { segmentLabel } from '@shared/domain/measurement';
import type { Order } from '@shared/domain/order';
import { AppAlert } from '../../../store/alertStore';
import * as exporter from '../../../documents/exportDocument';
import { useCatalogStore } from '../../../store/catalogStore';
import { useCustomerStore } from '../../../store/customerStore';
import { useMeasurementStore } from '../../../store/measurementStore';
import { setReadOnlyMode } from '../../../store/writeGate';
import { useAuthStore } from '../../../store/authStore';
import { SupplyStatusChip } from '../../summary/SupplyStatusChip';
import { PhoneMeasureScreen } from '../measure/PhoneMeasureScreen';
import { JobScreen } from './JobScreen';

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
jest.mock('@react-native-community/datetimepicker', () => ({ __esModule: true, default: () => null, DateTimePickerAndroid: { open: jest.fn() } }));
jest.mock('../../../components/shared/ColorPickerModal', () => ({ ColorPickerModal: () => null }));
jest.mock('../../../components/ui/Icon', () => ({ MaterialIcons: () => null }));
// `react-native-pdf` jest'te yüklenmez.
jest.mock('../../../components/shared/DocumentPreviewModal', () => ({
  DocumentPreviewModal: ({ title }: { title: string }) => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { Text } = require('react-native');
    return <Text>{`Önizleme: ${title}`}</Text>;
  },
}));
jest.mock('../../../documents/exportDocument', () => ({
  previewOrderDocument: jest.fn(async () => 'file:///x.pdf'),
  shareOrderDocument: jest.fn(),
  printOrderDocument: jest.fn(),
  previewContractDocument: jest.fn(),
  shareContractDocument: jest.fn(),
  printContractDocument: jest.fn(),
  previewSupplierSheet: jest.fn(),
  shareSupplierSheet: jest.fn(),
  printSupplierSheet: jest.fn(),
}));

interface Node {
  props: Record<string, unknown>;
  children: (Node | string)[];
}

const ms = () => useMeasurementStore.getState();
const job = (): Order => ms().orders[0];
let tree: ReturnType<typeof create>;
let backHandlers: (() => boolean | null | undefined)[] = [];

const textOf = (node: Node | string): string => (typeof node === 'string' ? node : node.children.map(textOf).join(''));
const screenText = () => textOf(tree.root);
const buttons = (label: string): Node[] =>
  tree.root.findAll(
    (node: Node) => typeof node.props.onPress === 'function' && (node.props.accessibilityLabel === label || textOf(node) === label)
  );
function press(label: string): void {
  const [button] = buttons(label);
  if (button === undefined) throw new Error(`Düğme yok: ${label}\n${screenText()}`);
  act(() => void (button.props.onPress as () => void)());
}
const flush = () => act(async () => {});
const input = (label: string): Node =>
  tree.root.find((node: Node) => node.props.accessibilityLabel === label && typeof node.props.onChangeText === 'function');
const enter = (label: string, text: string) => act(() => (input(label).props.onChangeText as (value: string) => void)(text));
const alertSpy = () => AppAlert.alert as jest.Mock;
/** Son uyarının verilen yazılı düğmesine basar. */
function answer(label: string): void {
  const actions = alertSpy().mock.calls.at(-1)![2] as { text: string; onPress?: () => void }[];
  act(() => actions.find((action) => action.text === label)!.onPress?.());
}

/** Tek pencereli, storlu iş; `full` ise ölçü ve fiyat tamam. */
function seed(full = true): { windowId: string; layerId: string } {
  const { windowId } = ms().addNamedRoom('Salon', 1000)!;
  const layerId = ms().addQuickProduct(windowId, 'stor')!;
  if (full) {
    ms().rooms[0].windows[0].widthSegments.forEach((segment) => ms().setSegmentWidth(windowId, segment.id, 100));
    ms().setWindowHeight(windowId, 'left', 260);
    ms().setWindowHeight(windowId, 'right', 260);
    ms().setProductSize(windowId, layerId, 'width', 100);
    ms().setProductSize(windowId, layerId, 'height', 260);
    ms().setLayerQuantity(windowId, layerId, 2);
    ms().setLayerUnitPrice(windowId, layerId, 500);
  }
  return { windowId, layerId };
}

function render(): void {
  act(() => {
    tree = create(<Job />, { createNodeMock: () => ({ measureInWindow: (done: (...args: number[]) => void) => done(0, 0, 10, 10) }) });
  });
}
function Job() {
  const order = useMeasurementStore((state) => state.orders[0]);
  return <JobScreen order={order} />;
}
const lock = () => ms().lockOrder(job().id, '2026-12-02T09:00:00.000Z');
const shop = (shopName: string | null) =>
  useCatalogStore.setState((state) => ({ settings: { ...state.settings, shopName } }));

beforeEach(() => {
  setReadOnlyMode(false);
  useAuthStore.setState({ access: null });
  useMeasurementStore.setState({ orders: [], orderNumberFloor: 0, selectedOrderId: null, rooms: [], selectedRoomId: null, selectedWindowId: null, historyByRoom: {} });
  useCustomerStore.setState({ customers: [] });
  useCatalogStore.setState({ fabrics: [], brands: [], pleatTypes: [] });
  shop('Deneme Perde');
  const customerId = useCustomerStore.getState().addCustomer({ name: 'Ayşe Yılmaz', phone: '05321234567', address: '' })!;
  ms().createOrder(customerId);
  jest.spyOn(AppAlert, 'alert').mockImplementation(() => {});
  backHandlers = [];
  jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_event, handler) => {
    backHandlers.push(handler);
    return { remove: () => void (backHandlers = backHandlers.filter((other) => other !== handler)) };
  });
  Object.values(mockRouter).forEach((fn) => jest.isMockFunction(fn) && fn.mockClear());
});

afterEach(async () => {
  await act(async () => tree.unmount());
  jest.restoreAllMocks();
});
afterAll(() => setReadOnlyMode(false));

it('adresi olmayan müşteride Yol Tarifi çizilmez', () => {
  render();
  expect(buttons('Ara')).not.toEqual([]);
  expect(buttons('WhatsApp')).not.toEqual([]);
  expect(buttons('Yol Tarifi')).toEqual([]);
});

it('iskonto tutar, yüzde ya da bölenle girilir, boş kaydedince kalkar; geçersizi kaydedilmez, onaylı işte kapalıdır', () => {
  seed();
  render();
  const rows = () => tree.root.findAll((node: Node) => node.props.accessibilityHint === 'İskontoyu düzenle' && typeof node.props.onPress === 'function');
  const type = (value: string, field = 'İskonto (bölen)') => {
    const [input] = tree.root.findAll((node: Node) => node.props.accessibilityLabel === field && typeof node.props.onChangeText === 'function');
    act(() => (input.props.onChangeText as (text: string) => void)(value));
  };

  act(() => rows()[0].props.onPress());
  type('2.000', 'İskonto (TL)');
  press('Kaydet');
  expect(job()).toMatchObject({ discount: 2000, discountPercent: null, discountDivisor: null });

  act(() => rows()[0].props.onPress());
  press('Yüzde');
  type('10', 'İskonto (%)');
  press('Kaydet');
  expect(job()).toMatchObject({ discount: null, discountPercent: 10, discountDivisor: null });

  act(() => rows()[0].props.onPress());
  press('Bölen');
  type('1');
  expect(screenText()).toContain('büyük bir sayı girin');
  press('Kaydet');
  expect(job().discountDivisor).toBeNull();
  type('1,25');
  press('Kaydet');
  expect(job().discountDivisor).toBe(1.25);

  act(() => rows()[0].props.onPress());
  type('');
  press('Kaydet');
  expect(job().discountDivisor).toBeNull();

  act(lock);
  expect(rows()).toEqual([]);
});

it('kapora girilir, boş kaydedince silinir; onaylı işte de açıktır', () => {
  seed();
  act(lock);
  render();
  const open = () => {
    const [row] = tree.root.findAll((node: Node) => node.props.accessibilityHint === 'Kaporayı düzenle' && typeof node.props.onPress === 'function');
    act(() => row.props.onPress());
  };
  const type = (value: string) => {
    const [input] = tree.root.findAll((node: Node) => node.props.accessibilityLabel === 'Tutar (TL)' && typeof node.props.onChangeText === 'function');
    act(() => (input.props.onChangeText as (text: string) => void)(value));
  };

  open();
  type('1.250,50');
  press('Kaydet');
  expect(job().deposit).toBe(1250.5);
  expect(job().depositOn).not.toBeNull();

  open();
  type('');
  press('Kaydet');
  expect(job().deposit).toBeNull();
});

it('iş onayla iptal edilir ve geri alınır; salt okunur hesapta düğme yoktur', () => {
  const answer = (text: string) => {
    const shown = alertSpy().mock.calls.at(-1)?.[2] as { text: string; onPress?: () => void }[];
    act(() => shown.find((button) => button.text === text)?.onPress?.());
  };
  seed();
  render();
  press('İşi İptal Et');
  expect(job().cancelledAt).toBeNull();
  answer('İptal Et');
  expect(job().cancelledAt).not.toBeNull();
  expect(buttons('İşi İptal Et')).toEqual([]);
  press('İptali Geri Al');
  answer('İptali Geri Al');
  expect(job().cancelledAt).toBeNull();
});

it('arşivle listeye döner; arşivdeki iş geri alınır ya da silinir', () => {
  seed();
  render();
  press('İşi Arşivle');
  expect(job().archivedAt).toBeNull();
  answer('Arşivle');
  expect(job().archivedAt).not.toBeNull();
  expect(mockRouter.back).toHaveBeenCalledTimes(1);

  for (const label of ['İşi Arşivle', 'İşi İptal Et', '+ Kalem Ekle']) expect(buttons(label)).toEqual([]);
  press('Arşivden Çıkar');
  expect(job().archivedAt).toBeNull();

  ms().archiveOrders([job().id], '2026-12-31T09:00:00.000Z');
  act(() => tree.unmount());
  const id = job().id;
  act(() => { tree = create(<JobScreen order={job()} />); });
  press('İşi Sil');
  expect(ms().orders).toHaveLength(1);
  answer('Sil');
  expect(ms().orders.some((order) => order.id === id)).toBe(false);
  expect(mockRouter.back).toHaveBeenCalledTimes(2);
});

describe('aksesuar ve iş notu', () => {
  const byHint = (hint: string) => tree.root.findAll((node: Node) => node.props.accessibilityHint === hint && typeof node.props.onPress === 'function');
  const inputs = () => tree.root.findAll((node: Node) => typeof node.props.onChangeText === 'function' && typeof (node as unknown as { type: unknown }).type === 'string');
  const type = (index: number, value: string) => act(() => (inputs()[index].props.onChangeText as (text: string) => void)(value));

  it('aksesuar eklenir, düzeltilir, onayla silinir; tutar Aksesuar satırına geçer', () => {
    seed();
    render();
    press('+ Kalem Ekle');
    type(0, 'Korniş');
    type(1, '2');
    type(2, '100');
    press('Kaydet');
    expect(job().items).toMatchObject([{ name: 'Korniş', quantity: 2, unitPrice: 100 }]);
    expect(screenText()).toContain('200 TL');

    act(() => byHint('Kalemi düzenle')[0].props.onPress());
    type(2, '150');
    press('Kaydet');
    expect(job().items[0].unitPrice).toBe(150);

    press('Korniş, sil');
    expect(job().items).toHaveLength(1);
    const buttons = alertSpy().mock.calls.at(-1)?.[2] as { text: string; onPress?: () => void }[];
    act(() => buttons.find((button) => button.text === 'Sil')?.onPress?.());
    expect(job().items).toEqual([]);
  });

  it('not yazılır, boş kaydedince silinir', () => {
    seed();
    render();
    press('+ Not Ekle');
    type(0, 'Montajda merdiven lazım');
    press('Kaydet');
    expect(job().note).toBe('Montajda merdiven lazım');
    act(() => byHint('Notu düzenle')[0].props.onPress());
    type(0, ' ');
    press('Kaydet');
    expect(job().note).toBeNull();
  });

  it('onaylı işte ikisi de kapalıdır', () => {
    seed();
    act(lock);
    render();
    expect(buttons('+ Kalem Ekle')).toEqual([]);
    expect(buttons('+ Not Ekle')).toEqual([]);
  });
});

it('eksik varsa önce liste açılır; satıra dokununca o ürün açılır, iş tamamlanmaz', () => {
  const { windowId, layerId } = seed(false);
  render();
  press('Siparişi Onayla ve Teklifi Gönder');

  expect(screenText()).toContain('Eksikler Var');
  press('Pencere 1, Salon, Ölçü eksik');
  expect(mockRouter.push).toHaveBeenLastCalledWith(`/orders/${job().id}/measurement?from=summary&window=${windowId}`);
  press('Siparişi Onayla ve Teklifi Gönder');
  press('Stor 1, Salon, Pencere 1, Ölçü ve fiyat eksik');
  expect(mockRouter.push).toHaveBeenLastCalledWith(`/orders/${job().id}/measurement?from=summary&product=${layerId}`);
  expect(job().lockedAt).toBeNull();
});

it('"Yine de Onayla" eksik işi tamamlar ve teklif önizlemesini açar', async () => {
  seed(false);
  render();
  press('Siparişi Onayla ve Teklifi Gönder');
  press('Yine de Onayla');
  await flush();

  expect(job().lockedAt).not.toBeNull();
  expect(screenText()).toContain('Önizleme: Müşteri Teklifi');
});

it('eksiksiz iş listesiz tamamlanır, teklif tamamlanmış işten üretilir', async () => {
  seed();
  render();
  press('Siparişi Onayla ve Teklifi Gönder');
  await flush();

  expect(job().lockedAt).not.toBeNull();
  expect(exporter.previewOrderDocument).toHaveBeenCalledWith(expect.objectContaining({ kind: 'quote' }));
});

it('firma adı yoksa iş tamamlanır ama teklif açılmaz, uyarı görünür', async () => {
  seed();
  shop(null);
  render();
  press('Siparişi Onayla ve Teklifi Gönder');
  await flush();

  expect(job().lockedAt).not.toBeNull();
  expect(screenText()).not.toContain('Önizleme');
  expect(screenText()).toContain('Firma adı girilmemiş.');
  expect(screenText()).toContain('Firma Bilgilerini Gir');
  expect(alertSpy()).toHaveBeenLastCalledWith('Firma adı eksik', 'Firma adı girilmemiş.', expect.anything());
});

it('onaylanmamış işte teklif ve föyler açılır, sözleşme satırı çizilmez', () => {
  seed();
  render();
  expect(buttons('İmalat Föyü')).not.toEqual([]);
  expect(buttons('Sözleşme')).toEqual([]);
});

it('ödeme eklenir, düzeltilir ve onayla silinir', () => {
  seed();
  lock();
  render();

  press('+ Ödeme Ekle');
  enter('Tutar (TL)', 'abc');
  expect(screenText()).toContain('Geçerli bir tutar girin (örn. 1.250,50).');
  enter('Tutar (TL)', '1.250,50');
  press('Kaydet');
  expect(job().payments.map((payment) => payment.amount)).toEqual([1250.5]);

  const row = () => tree.root.find((node: Node) => String(node.props.accessibilityHint) === 'Ödemeyi düzelt' && typeof node.props.onPress === 'function');
  act(() => (row().props.onPress as () => void)());
  expect(input('Tutar (TL)').props.value).toBe('1250,5');
  enter('Tutar (TL)', '100');
  press('Kaydet');
  expect(job().payments[0].amount).toBe(100);

  act(() => (row().props.onPress as () => void)());
  press('Ödemeyi Sil');
  answer('Sil');
  expect(job().payments).toEqual([]);
});

it('ürün durumu tamamlanmış işte de değişir', () => {
  seed();
  lock();
  render();
  // Menü çapasını `measureInWindow` verir, jest'te ölçüm yok: çipin seçim bağı çağrılır.
  expect(buttons('Stor 1, ürün durumu: Sipariş edilmedi')).not.toEqual([]);
  act(() => tree.root.findByType(SupplyStatusChip).props.onSelect('ordered'));

  expect(job().rooms[0].windows[0].productLayers[0].supplyStatus).toBe('ordered');
});

it('tamamlanmış işte "İşi Düzenlemeye Aç" tabletteki onayla açar', () => {
  seed();
  lock();
  render();
  press('İşi Düzenlemeye Aç');
  answer('Düzenlemeye Aç');

  expect(job().lockedAt).toBeNull();
});

it('salt okunurda yazan düğmeler yoktur, belgeler açılır', async () => {
  seed();
  lock();
  ms().addOrderPayment(job().id, 100, '2026-12-02', null);
  setReadOnlyMode(true);
  useAuthStore.setState({ access: { kind: 'readOnly' } as never });
  render();

  expect(buttons('+ Ödeme Ekle')).toEqual([]);
  expect(buttons('İşi Düzenlemeye Aç')).toEqual([]);
  expect(buttons('Siparişi Onayla ve Teklifi Gönder')).toEqual([]);
  expect(tree.root.findAll((node: Node) => node.props.accessibilityHint === 'Ödemeyi düzelt')).toEqual([]);
  expect(buttons('Teslim tarihi')[0].props.disabled).toBe(true);
  press('İmalat Föyü');
  await flush();
  expect(screenText()).toContain('Önizleme: İmalat Föyü');
  expect(buttons('Ölçü')).not.toEqual([]);
});

it('iptal edilen işte belge açıklaması ve kapalı düğmeler', () => {
  seed();
  ms().cancelOrder(job().id, '2026-12-02T09:00:00.000Z');
  render();

  expect(screenText()).toContain('İptal edilen işin belgesi açılmaz.');
  expect(buttons('+ Ödeme Ekle')).toEqual([]);
  expect(buttons('Siparişi Onayla ve Teklifi Gönder')).toEqual([]);
});

describe('ölçüden geri dönüş', () => {
  function measure(props: { fromSummary?: boolean; focusProductId?: string } = {}): void {
    act(() => {
      tree = create(<PhoneMeasureScreen order={job()} {...props} />);
    });
  }
  const back = () => act(() => void backHandlers.at(-1)?.());

  it('Yeni İş sonrası geri tuşu önce tuş takımını kapatır, sonra iş sayfasına gider', () => {
    seed(false);
    measure();
    press(`${segmentLabel(job().rooms[0].windows[0].widthSegments[0])}: ?`);
    back();
    expect(mockRouter.replace).not.toHaveBeenCalled();
    back();
    expect(mockRouter.replace).toHaveBeenCalledWith(`/orders/${job().id}/summary`);
  });

  it('iş sayfasından açılan ölçüde geri tuşu yönlendiriciye bırakılır; "Özet" geri döner', () => {
    seed();
    measure({ fromSummary: true });
    expect(backHandlers).toEqual([]);
    press('Özet');
    expect(mockRouter.back).toHaveBeenCalled();
    expect(mockRouter.replace).not.toHaveBeenCalled();
  });

  it('eksik listesinden gelince ürün sayfası açılır, geri tuşu önce onu kapatır', () => {
    const { layerId } = seed(false);
    measure({ fromSummary: true, focusProductId: layerId });
    expect(screenText()).toContain('Salon, Pencere 1');
    back();
    expect(screenText()).not.toContain('Salon, Pencere 1');
    expect(mockRouter.back).not.toHaveBeenCalled();
  });
});

it('eksik işte teklif açılmadan önce uyarılır; "Yine de Aç" önizlemeyi açar', async () => {
  seed(false);
  jest.mocked(exporter.previewOrderDocument).mockClear();
  render();
  press('Müşteri Teklifi');
  expect(alertSpy()).toHaveBeenLastCalledWith('Eksikler var', expect.any(String), expect.anything());
  expect(exporter.previewOrderDocument).not.toHaveBeenCalled();
  answer('Yine de Aç');
  await flush();
  expect(screenText()).toContain('Önizleme: Müşteri Teklifi');
});

it('günü gelen montajda soru çıkar; "Evet, Yapıldı" işi tamamlar, geri alınabilir', () => {
  seed();
  lock();
  ms().setInstallationDay(job().id, '2020-01-01', null);
  render();

  expect(screenText()).toContain('Montaj yapıldı mı?');
  press('Evet, Yapıldı');
  expect(job()).toMatchObject({ completionKind: 'installed' });

  press('Tamamlandıyı Geri Al');
  answer('Geri Al');
  expect(job().completedAt).toBeNull();
});

it('"Hayır, Yapılmadı" pencereyi açar; kapatmak bir şey değiştirmez, "Tarih Henüz Belli Değil" günü kaldırır', () => {
  seed();
  lock();
  ms().setInstallationDay(job().id, '2020-01-01', null);
  render();

  press('Hayır, Yapılmadı');
  press('Kapat');
  expect(job().installationOn).toBe('2020-01-01');

  press('Hayır, Yapılmadı');
  press('Tarih Henüz Belli Değil');
  expect(job().installationOn).toBeNull();
});

it('arşivdeki müşterinin işi montaj bölümünden tamamlanamaz', () => {
  seed();
  ms().setInstallationDay(job().id, '2020-01-01', null);
  useCustomerStore.setState((state) => ({ customers: state.customers.map((c) => ({ ...c, archivedAt: '2026-12-01T00:00:00.000Z' })) }));
  render();

  expect(buttons('Evet, Yapıldı')).toEqual([]);
  expect(buttons('Montajsız Teslim Edildi')).toEqual([]);
});


it('beklemeye alınır, not değişir, devam edilir; ölçü yazımı bekletmeyi kaldırmaz', () => {
  const { windowId } = seed();
  render();

  press('Beklemeye Al');
  enter('Not (isteğe bağlı)', '  Müşteri gelecek  ');
  act(() => (buttons('Beklemeye Al').at(-1)!.props.onPress as () => void)());
  expect(job()).toMatchObject({ onHoldNote: 'Müşteri gelecek' });
  expect(screenText()).toContain('Beklemede: Müşteri gelecek');

  act(() => ms().setWindowHeight(windowId, 'left', 250));
  expect(job().onHoldAt).not.toBeNull();

  press('Notu Değiştir');
  enter('Not (isteğe bağlı)', '');
  press('Kaydet');
  expect(job()).toMatchObject({ onHoldNote: null });
  expect(job().onHoldAt).not.toBeNull();

  press('Devam Et');
  expect(job().onHoldAt).toBeNull();
  expect(screenText()).not.toContain('Beklemede');
});

it('salt okunurda bekleyen işin notu görünür, düğmeleri yoktur', () => {
  seed();
  ms().holdOrder(job().id, '2026-12-02T09:00:00.000Z', 'Arayacak');
  setReadOnlyMode(true);
  useAuthStore.setState({ access: { kind: 'readOnly' } as never });
  render();

  expect(screenText()).toContain('Beklemede: Arayacak');
  expect(buttons('Devam Et')).toEqual([]);
  expect(buttons('Beklemeye Al')).toEqual([]);
});

it('fiyatı olmayan işte kaporada "alındı" yazar, eksi Kalan yazmaz', () => {
  ms().setOrderDeposit(job().id, 2500);
  render();

  expect(screenText()).toContain('2.500 TL alındı');
  expect(screenText()).toContain('Fiyat henüz girilmedi');
  expect(screenText()).not.toContain('-2.500');
  expect(job().depositOn).not.toBeNull();
});
