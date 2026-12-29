import type { ReactElement } from 'react';

import { usePushStore } from '../../store/pushStore';
import { PushCard } from '../phone/today/PushCard';
import { PushSwitch } from './PushSwitch';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { act, create } = require('react-test-renderer');

jest.mock('../../remote/config', () => ({ AUTH_ENABLED: true, isRemoteConfigured: () => true }));
jest.mock('../../components/ui/Icon', () => ({ MaterialIcons: () => null }));
jest.mock('expo-sqlite/kv-store', () => ({ __esModule: true, default: { getItemSync: () => null, setItemSync: () => {}, removeItemSync: () => {} } }));
jest.mock('../../store/authStore', () => ({ useAuthStore: { getState: () => ({ phase: 'loading', status: null }) } }));
jest.mock('../../remote/push', () => ({ subscribePushDevice: jest.fn(), unsubscribePushDevice: jest.fn() }));

const actions = { enable: jest.fn(async () => {}), disable: jest.fn(async () => {}), dismiss: jest.fn(async () => {}) };
let tree: ReturnType<typeof create>;

beforeEach(() => {
  jest.clearAllMocks();
  usePushStore.setState({ choice: null, permission: 'unknown', registered: false, busy: false, ...actions });
});
afterEach(() => act(() => tree.unmount()));

function show(element: ReactElement) {
  act(() => {
    tree = create(element);
  });
}
type Node = { type: unknown; props: { accessibilityLabel?: string; onPress?: () => void; accessibilityState?: { checked?: boolean } } };
const button = (label: string): Node | undefined =>
  tree.root.findAll((node: Node) => node.props.accessibilityLabel === label && typeof node.props.onPress === 'function')[0];
const press = (label: string) => act(() => button(label)!.props.onPress!());
const screen = () => JSON.stringify(tree.toJSON());

it('kart yalnız sorulmamışken görünür; düğmeler izni ya da reddi yazar', () => {
  show(<PushCard />);
  expect(screen()).toContain('Teslim ve randevuları hatırlatalım');
  const pressText = (label: string) =>
    act(() => tree.root.findAll((node: { props: { label?: string; onPress?: () => void } }) => node.props.label === label)[0].props.onPress());
  pressText('Bildirimleri Aç');
  pressText('Şimdi Değil');
  expect(actions.enable).toHaveBeenCalledTimes(1);
  expect(actions.dismiss).toHaveBeenCalledTimes(1);
  act(() => usePushStore.setState({ choice: 'off' }));
  expect(tree.toJSON()).toBeNull();
});

it('anahtar kapalıyken açar, açıkken kapatır', () => {
  show(<PushSwitch />);
  expect(button('Bildirimler')!.props.accessibilityState!.checked).toBe(false);
  press('Bildirimler');
  expect(actions.enable).toHaveBeenCalled();
  act(() => usePushStore.setState({ choice: 'on', permission: 'granted', registered: true }));
  expect(button('Bildirimler')!.props.accessibilityState!.checked).toBe(true);
  expect(screen()).not.toContain('henüz açılamadı');
  press('Bildirimler');
  expect(actions.disable).toHaveBeenCalled();
});

it('izin cihazda kapalıysa Ayarları Aç', () => {
  usePushStore.setState({ choice: 'on', permission: 'denied' });
  show(<PushSwitch />);
  expect(button('Bildirimler')!.props.accessibilityState!.checked).toBe(false);
  expect(button('Ayarları Aç')).toBeDefined();
});
