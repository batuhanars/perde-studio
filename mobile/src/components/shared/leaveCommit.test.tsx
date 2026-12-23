import { AppState } from 'react-native';

import { defaultShopSettings } from '@shared/domain/catalog';
import { defaultOptions } from '@shared/domain/productOptions';
import type { Signature } from '@shared/domain/signature';
import type { ProductLayer, Window } from '@shared/domain/types';
import { useCatalogStore } from '../../store/catalogStore';
import { useCustomerStore } from '../../store/customerStore';
import { useMeasurementStore } from '../../store/measurementStore';
import { ContractScreen } from '../../screens/contract/ContractScreen';
import { ProductOptionsContent } from '../../screens/measurement/components/ProductOptionsContent';
import { RoomRow } from '../../screens/measurement/components/RoomRow';

// Tablet Canlı B2-6: yazılmış metin, alandan çıkış (blur) gelmeden ekran kapanınca ya da uygulama arkaya alınınca kaybolmaz.

// react-test-renderer tip paketi projede yok (yeni paket eklenmez); jest-expo ile gelir.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { act, create } = require('react-test-renderer');

jest.mock('expo-router', () => ({ useRouter: () => ({ canGoBack: () => true, back: () => {}, replace: () => {} }) }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('../../documents/exportDocument', () => ({}));
jest.mock('./DocumentPreviewModal', () => ({ DocumentPreviewModal: () => null }));
jest.mock('./useExportRunner', () => ({ useExportRunner: () => ({ busy: false, run: async () => {} }) }));
jest.mock('./ColorPickerModal', () => ({ ColorPickerModal: () => null }));
jest.mock('../../screens/contract/components/ContractDocumentView', () => ({ ContractDocumentView: () => null }));
jest.mock('../../screens/contract/components/ContractTopBar', () => ({ ContractTopBar: () => null }));
jest.mock('../../screens/contract/components/SignaturePad', () => ({ SignaturePad: () => null }));

let listeners: ((state: string) => void)[] = [];
beforeEach(() => {
  listeners = [];
  jest.spyOn(AppState, 'addEventListener').mockImplementation(((_event: string, handler: (state: string) => void) => {
    listeners.push(handler);
    return { remove: () => (listeners = listeners.filter((item) => item !== handler)) };
  }) as never);
  useCatalogStore.setState({ settings: defaultShopSettings(), contractClauses: [], fabrics: [], pleatTypes: [], productVariants: [] });
});
afterEach(() => jest.restoreAllMocks());

const background = () => act(() => listeners.forEach((listener) => listener('background')));

function newOrder(): string {
  const customerId = useCustomerStore.getState().addCustomer({ name: 'Deneme', phone: '0500', address: 'Adres' }) as string;
  const orderId = useMeasurementStore.getState().createOrder(customerId);
  useMeasurementStore.getState().lockOrder(orderId, '2026-12-23T10:00:00.000Z');
  return orderId;
}
const orderOf = (orderId: string) => useMeasurementStore.getState().orders.find((order) => order.id === orderId)!;

function renderContract(orderId: string) {
  let tree: ReturnType<typeof create>;
  act(() => {
    tree = create(<ContractScreen order={orderOf(orderId)} />);
  });
  const type = (text: string) => act(() => tree.root.findByProps({ accessibilityLabel: 'Ödeme Şartları' }).props.onChangeText(text));
  return { type, leave: () => act(() => tree.unmount()) };
}

describe('Sözleşme: ödeme şartları', () => {
  test('ekran blur gelmeden kapanınca yazılan metin depoya yazılır', () => {
    const orderId = newOrder();
    const screen = renderContract(orderId);
    screen.type('Kalan teslimde');
    expect(orderOf(orderId).paymentTerms).toBeNull(); // her tuşta yazım yok
    screen.leave();
    expect(orderOf(orderId).paymentTerms).toBe('Kalan teslimde');
  });

  test('uygulama arkaya alınınca yazılır, sonraki çıkış ikinci kez yazmaz', () => {
    const orderId = newOrder();
    const screen = renderContract(orderId);
    screen.type('Peşin');
    background();
    expect(orderOf(orderId).paymentTerms).toBe('Peşin');
    const orders = useMeasurementStore.getState().orders;
    screen.leave();
    expect(useMeasurementStore.getState().orders).toBe(orders);
  });

  test('dokunulmamış alan hiçbir şey yazmaz', () => {
    const orderId = newOrder();
    const screen = renderContract(orderId);
    act(() => useMeasurementStore.getState().setOrderPaymentTerms(orderId, 'Uzaktan gelen'));
    const orders = useMeasurementStore.getState().orders;
    background();
    screen.leave();
    expect(useMeasurementStore.getState().orders).toBe(orders);
  });

  test('yazarken imzalanan siparişe yazılmaz', () => {
    const orderId = newOrder();
    const screen = renderContract(orderId);
    screen.type('Geç kaldı');
    act(() =>
      useMeasurementStore.setState((state) => ({
        orders: state.orders.map((order) =>
          order.id === orderId ? { ...order, contract: { customerSignature: {} as Signature } as never } : order,
        ),
      })),
    );
    screen.leave();
    expect(orderOf(orderId).paymentTerms).toBeNull();
  });

  test('sipariş uzaktan silindiyse çıkış çökmez', () => {
    const orderId = newOrder();
    const screen = renderContract(orderId);
    screen.type('Yetim metin');
    act(() => useMeasurementStore.setState((state) => ({ orders: state.orders.filter((order) => order.id !== orderId) })));
    expect(() => screen.leave()).not.toThrow();
  });
});

describe('Plise kasa rengi', () => {
  function renderOptions() {
    const layer = { id: 'layer', type: 'plise', options: defaultOptions('plise') } as unknown as ProductLayer;
    const win = { id: 'win', productLayers: [layer] } as unknown as Window;
    const write = jest.fn();
    useMeasurementStore.setState({ setLayerOptions: write });
    let tree: ReturnType<typeof create>;
    act(() => {
      tree = create(<ProductOptionsContent win={win} layer={layer} />);
    });
    const type = (text: string) => act(() => tree.root.findByProps({ accessibilityLabel: 'Kasa rengi' }).props.onChangeText(text));
    return { type, write, leave: () => act(() => tree.unmount()) };
  }

  test('arkaya alınınca yazılır', () => {
    const form = renderOptions();
    form.type('Antrasit');
    background();
    expect(form.write).toHaveBeenCalledWith('win', 'layer', { frameColor: 'Antrasit' });
    form.leave();
  });

  test('pencere kapanınca yazılır, dokunulmadıysa yazılmaz', () => {
    const untouched = renderOptions();
    background();
    untouched.leave();
    expect(untouched.write).not.toHaveBeenCalled();
    const form = renderOptions();
    form.type('Beyaz');
    form.leave();
    expect(form.write).toHaveBeenCalledTimes(1);
  });
});

describe('Oda adı', () => {
  function renderRoom() {
    const customerId = useCustomerStore.getState().addCustomer({ name: 'Oda', phone: '0501', address: 'Adres' }) as string;
    useMeasurementStore.getState().createOrder(customerId);
    const roomId = useMeasurementStore.getState().addRoom() as string;
    const room = useMeasurementStore.getState().rooms[0];
    let tree: ReturnType<typeof create>;
    act(() => {
      tree = create(
        <RoomRow room={room} selected onSelect={() => {}} focusRoomId={null} onFocusHandled={() => {}} onRequestCloseOverlays={() => {}} />,
      );
    });
    act(() => {
      useMeasurementStore.getState().beginEditingRoomName(roomId, false);
      useMeasurementStore.getState().setEditingRoomDraft('Salon');
    });
    const name = () => useMeasurementStore.getState().rooms[0].name;
    return { name, leave: () => act(() => tree.unmount()) };
  }

  test('satır blur gelmeden sökülünce ad yazılır ve düzenleme kapanır', () => {
    const row = renderRoom();
    row.leave();
    expect(row.name()).toBe('Salon');
    expect(useMeasurementStore.getState().editingRoomId).toBeNull();
  });

  test('uygulama arkaya alınınca ad yazılır', () => {
    const row = renderRoom();
    background();
    expect(row.name()).toBe('Salon');
    row.leave();
  });
});
