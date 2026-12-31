import type { ReactElement } from 'react';

import { defaultShopSettings, type Fabric } from '@shared/domain/catalog';
import { useCatalogStore } from '../../../store/catalogStore';
import { setReadOnlyMode } from '../../../store/writeGate';
import { PhoneCatalogScreen } from '../catalog/PhoneCatalogScreen';
import { PriceSettingsPage } from './PriceSettingsPage';
import { QuantityRulesPage } from './QuantityRulesPage';
import { ShopInfoPage } from './ShopInfoPage';

// react-test-renderer tip paketi projede yok (yeni paket eklenmez); jest-expo ile gelir.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { act, create } = require('react-test-renderer');

let mockReadOnly = false;
jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn(), back: jest.fn() }) }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('../../../components/ui/Icon', () => ({ MaterialIcons: () => null }));
jest.mock('../../../store/authStore', () => ({ useAccountReadOnly: () => mockReadOnly }));
jest.mock('../../../documents/logoPicker', () => ({ pickLogoDataUri: jest.fn() }));

interface Node {
  props: Record<string, unknown>;
  children: (Node | string)[];
}

let tree: ReturnType<typeof create>;
const textOf = (node: Node | string): string => (typeof node === 'string' ? node : node.children.map(textOf).join(''));
const buttons = (label: string): Node[] =>
  tree.root.findAll(
    (node: Node) => typeof node.props.onPress === 'function' && (node.props.accessibilityLabel === label || textOf(node) === label)
  );
const press = (label: string) => act(() => (buttons(label)[0].props.onPress as () => void)());
const write = (label: string, value: string) => {
  const [input] = tree.root.findAll((node: Node) => node.props.accessibilityLabel === label && typeof node.props.onChangeText === 'function');
  act(() => (input.props.onChangeText as (text: string) => void)(value));
};
const show = (element: ReactElement) => act(() => { tree = create(element); });

const fabric = (id: string, category: Fabric['category']): Fabric => ({
  id, category, brand: 'Marka', brandId: null, model: id, color: null, unit: 'mt', unitPrice: null,
  priceUpdatedAt: null, lastUsedAt: null, createdAt: '2026-12-01T00:00:00.000Z', archivedAt: null,
});

beforeEach(() => {
  jest.useFakeTimers();
  mockReadOnly = false;
  setReadOnlyMode(false);
  useCatalogStore.setState({
    brands: [],
    fabrics: [fabric('Keten', 'fabric'), fabric('Kornis', 'accessory')],
    pleatTypes: [{ id: 'p1', sortIndex: 0, name: 'Sık', ratio: 2.5, archivedAt: null }],
    productVariants: [],
    settings: defaultShopSettings(),
  });
});
afterEach(() => {
  act(() => tree.unmount());
  jest.useRealTimers();
});

it('en az m² ve yuvarlama: canlı örnek, tek Kaydet üç alanı yazar', () => {
  show(<QuantityRulesPage />);
  write('Plisede en az (m²)', '1');
  write('Yuvarlama adımı (mt / m²)', '0,1');
  expect(textOf(tree.root)).toContain('0,39 m² → 1,00 m²');
  expect(useCatalogStore.getState().settings.minPliseM2).toBeNull();
  press('Kaydet');
  expect(useCatalogStore.getState().settings).toMatchObject({ minPliseM2: 1, minMechanicalM2: null, quantityRoundStep: 0.1 });
});

it('katalog: grup değişince o grubun kayıtları; salt okunurda yazan düğme yok', () => {
  show(<PhoneCatalogScreen />);
  expect(textOf(tree.root)).toContain('Keten');
  expect(textOf(tree.root)).not.toContain('Kornis');
  press('Aksesuar');
  expect(textOf(tree.root)).toContain('Kornis');
  expect(buttons('Yeni Aksesuar').length).toBeGreaterThan(0);
  act(() => tree.unmount());
  mockReadOnly = true;
  show(<PhoneCatalogScreen />);
  expect(buttons('Yeni Kumaş')).toEqual([]);
});

it('fiyat ayarları: satır özetleri; salt okunurda ekleme düğmesi yok', () => {
  show(<PriceSettingsPage />);
  expect(textOf(tree.root)).toContain('2,5 kat');
  expect(textOf(tree.root)).toContain('Girilmedi');
  act(() => tree.unmount());
  mockReadOnly = true;
  show(<PriceSettingsPage />);
  expect(buttons('Pile Türü Ekle')).toEqual([]);
  expect(textOf(tree.root)).toContain('2,5 kat');
});

it('firma bilgileri: alanlar görünür; salt okunurda Düzenle yok', () => {
  useCatalogStore.setState((state) => ({ settings: { ...state.settings, shopName: 'Örnek Perde', shopAddress: 'Uzun Mahalle 1' } }));
  show(<ShopInfoPage />);
  expect(textOf(tree.root)).toContain('Örnek Perde');
  expect(textOf(tree.root)).toContain('Uzun Mahalle 1');
  expect(buttons('Düzenle').length).toBeGreaterThan(0);
  act(() => tree.unmount());
  mockReadOnly = true;
  show(<ShopInfoPage />);
  expect(buttons('Düzenle')).toEqual([]);
});

