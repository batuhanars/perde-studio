import type { Supplier } from '@shared/domain/supplier';
import tr from '../../../../panel/src/locales/tr.json';
import { useCatalogStore } from '../../store/catalogStore';
import { useMessageStore } from '../../store/messageStore';
import { useSupplierStore } from '../../store/supplierStore';
import { SupplierFormBox } from './SupplierFormBox';
import { SUPPLIER_ERROR_TEXT, SUPPLIER_TEXT } from './supplierTexts';
import { SuppliersScreen } from './SuppliersScreen';

// react-test-renderer tip paketi projede yok (yeni paket eklenmez); jest-expo ile gelir.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { act, create } = require('react-test-renderer');

jest.mock('../../components/ui/Icon', () => ({ MaterialIcons: () => null }));
jest.mock('../shell/ScreenTopBar', () => ({ ScreenTopBar: () => null }));
jest.mock('../../remote/config', () => ({ AUTH_ENABLED: true, isRemoteConfigured: () => true }));
jest.mock('expo-sqlite/kv-store', () => ({ __esModule: true, default: { getItemSync: () => null, setItemSync: () => {}, removeItemSync: () => {} } }));
let mockOnline = true;
jest.mock('./useOnline', () => ({ useOnline: () => mockOnline }));
let mockReadOnly = false;
const mockAuth = { phase: 'ready', access: { kind: 'open' }, status: { role: 'owner', companyId: 'f1' } };
jest.mock('../../store/authStore', () => ({
  useAccountReadOnly: () => mockReadOnly,
  useAuthStore: Object.assign((selector: (state: unknown) => unknown) => selector(mockAuth), { getState: () => mockAuth }),
}));
const mockList = jest.fn();
const mockPush = jest.fn();
jest.mock('../../remote/suppliers', () => ({ listSuppliers: () => mockList(), pushSuppliers: (p: unknown) => mockPush(p) }));
jest.mock('../../store/customerSync', () => ({ isBrandUnsent: () => false, syncWithTimeout: async () => {} }));
jest.mock('../../store/syncStore', () => ({ useSyncStore: { getState: () => ({ syncNow: async () => {} }) } }));

const supplier = (id: string, name: string, patch: Partial<Supplier> = {}): Supplier => ({
  id,
  name,
  contactName: null,
  phone: null,
  email: null,
  address: null,
  taxOffice: null,
  taxNumber: null,
  note: null,
  createdAt: '2026-12-01T00:00:00.000Z',
  archivedAt: null,
  ...patch,
});
const brand = (id: string, name: string) => ({ id, name, supplierName: null, phone: null, email: null, address: null, note: null, createdAt: '', archivedAt: null });

const SUPPLIERS = [
  supplier('s2', 'Zeytin Tekstil'),
  supplier('s1', 'Çınar Perde', { phone: '0500 000 00 00' }),
  supplier('s3', 'Eski Firma', { archivedAt: '2026-12-02T00:00:00.000Z' }),
];

let tree: ReturnType<typeof create>;
type Node = { type: unknown; props: Record<string, any>; findAll: (m: (n: Node) => boolean) => Node[] };
const words = (node: Node) => [node.props.children].flat().filter((c) => typeof c === 'string' || typeof c === 'number').join('');
const text = () => tree.root.findAll((n: Node) => n.type === 'Text').map(words).join('|');
const byLabel = (label: string): Node | undefined =>
  tree.root.findAll((n: Node) => n.props.accessibilityLabel === label && (n.props.onPress !== undefined || n.props.onChangeText !== undefined))[0];
const press = (label: string) =>
  act(async () => {
    byLabel(label)!.props.onPress();
    await Promise.resolve();
  });
const type = (label: string, value: string) =>
  act(() => {
    byLabel(label)!.props.onChangeText(value);
  });
const show = (element: React.ReactElement) =>
  act(async () => {
    tree = create(element);
  });

beforeEach(() => {
  jest.useFakeTimers();
  mockOnline = true;
  mockReadOnly = false;
  mockPush.mockReset().mockResolvedValue(null);
  mockList.mockReset().mockResolvedValue({ suppliers: SUPPLIERS, brandSupplierIds: new Map([['b1', 's2']]) });
  useCatalogStore.setState({ brands: [brand('b1', 'Nova'), brand('b2', 'Taç')] });
  useSupplierStore.getState().clear();
  useMessageStore.getState().hide();
});
afterEach(() => {
  act(() => tree.unmount());
  jest.useRealTimers();
});

it('Türkçe sırayla listeler; marka adıyla arar; arşiv kapalı durur', async () => {
  await show(<SuppliersScreen />);
  expect(text().indexOf('Çınar Perde')).toBeLessThan(text().indexOf('Zeytin Tekstil'));
  expect(text()).not.toContain('Eski Firma');
  expect(byLabel('Çınar Perde, ara')).toBeDefined();
  await press(SUPPLIER_TEXT.archived);
  expect(text()).toContain('Eski Firma');
  await type(SUPPLIER_TEXT.search, 'nova');
  expect(text()).toContain('Zeytin Tekstil');
  expect(text()).not.toContain('Çınar Perde');
});

it('internet yokken: liste yoksa söylenir; formda Kaydet pasif, nedeni yazar, girilen durur', async () => {
  mockOnline = false;
  await show(<SuppliersScreen />);
  expect(text()).toContain(SUPPLIER_TEXT.offlineEmpty);
  await press(SUPPLIER_TEXT.add);
  await type(SUPPLIER_TEXT.name, 'Deneme');
  expect(text()).toContain(SUPPLIER_TEXT.offlineWrite);
  expect(byLabel('Kaydet')!.props.disabled).toBe(true);
  expect(byLabel(SUPPLIER_TEXT.name)!.props.value).toBe('Deneme');
});

it('salt okunur hesap görür, yazamaz', async () => {
  mockReadOnly = true;
  await show(<SuppliersScreen />);
  expect(byLabel(SUPPLIER_TEXT.add)).toBeUndefined();
  await press('Çınar Perde');
  expect(byLabel('Kaydet')).toBeUndefined();
  expect(byLabel(SUPPLIER_TEXT.name)!.props.editable).toBe(false);
});

it('başka tedarikçiden geçen marka söylenir ve tek yükte taşınır', async () => {
  await useSupplierStore.getState().refresh();
  const onClose = jest.fn();
  await show(<SupplierFormBox supplier={SUPPLIERS[1]} writable online onClose={onClose} />);
  await press('Nova');
  expect(text()).toContain(SUPPLIER_TEXT.moves('Nova', 'Zeytin Tekstil'));
  await press('Kaydet');
  expect(mockPush).toHaveBeenCalledWith({ tables: { brands: [{ id: 'b1', supplier_id: 's1' }] } });
  expect(useMessageStore.getState().message?.text).toBe('Tedarikçi kaydedildi.');
  expect(onClose).toHaveBeenCalled();
});

it('yeni kayıt reddedilirse form durur; yineleme aynı kimliği gönderir', async () => {
  await useSupplierStore.getState().refresh();
  const onClose = jest.fn();
  mockPush.mockResolvedValueOnce('rejected');
  await show(<SupplierFormBox supplier={null} writable online onClose={onClose} />);
  await type(SUPPLIER_TEXT.name, 'Zeytin tekstil');
  expect(text()).toContain(SUPPLIER_TEXT.sameName('Zeytin Tekstil'));
  await press('Kaydet');
  expect(text()).toContain(SUPPLIER_ERROR_TEXT.rejected);
  expect(useMessageStore.getState().message).toBeNull();
  expect(onClose).not.toHaveBeenCalled();
  await press('Kaydet');
  const [first, second] = mockPush.mock.calls.map(([payload]) => payload.tables.suppliers[0].id);
  expect(second).toBe(first);
  expect(useMessageStore.getState().message?.text).toBe('Tedarikçi eklendi.');
});

it('form kuralı ve sözler panelle aynı', () => {
  const form = tr.catalog.supplierForm;
  expect(SUPPLIER_ERROR_TEXT).toMatchObject(form.errors);
  for (const key of ['name', 'contactName', 'phone', 'email', 'address', 'taxOffice', 'taxNumber', 'note'] as const) {
    expect(SUPPLIER_TEXT[key]).toBe(form[key]);
  }
  expect(SUPPLIER_TEXT.sameName('A')).toBe(form.sameName.replace('{name}', 'A'));
  expect(SUPPLIER_TEXT.deleteBlocked).toBe(tr.catalog.supplierDelete.blocked);
});
