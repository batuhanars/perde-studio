import type { Supplier } from '@shared/domain/supplier';
import type { PushPayload } from '@shared/sync/pushPayload';
import { RemoteFailure } from '../remote/errors';
import { useSupplierStore } from './supplierStore';
import { setReadOnlyMode } from './writeGate';

jest.mock('../remote/config', () => ({ AUTH_ENABLED: true, isRemoteConfigured: () => true }));

jest.mock('./authStore', () => {
  const { create } = require('zustand');
  return { useAuthStore: create(() => ({ phase: 'ready', access: { kind: 'open' }, status: { role: 'owner', companyId: 'f1' } })) };
});

const mockKv = new Map<string, string>();
jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: {
    getItemSync: (key: string) => mockKv.get(key) ?? null,
    setItemSync: (key: string, value: string) => void mockKv.set(key, value),
    removeItemSync: (key: string) => void mockKv.delete(key),
  },
}));

const mockList = jest.fn();
const mockPush = jest.fn();
jest.mock('../remote/suppliers', () => ({
  listSuppliers: () => mockList(),
  pushSuppliers: (payload: unknown) => mockPush(payload),
}));

const mockUnsent = jest.fn<boolean, [string]>();
const mockSync = jest.fn(async () => {});
jest.mock('./customerSync', () => ({ isBrandUnsent: (id: string) => mockUnsent(id), syncWithTimeout: () => mockSync() }));
const mockSyncNow = jest.fn(async () => {});
jest.mock('./syncStore', () => ({ useSyncStore: { getState: () => ({ syncNow: mockSyncNow }) } }));

const auth = () => (require('./authStore') as { useAuthStore: { setState: (s: Record<string, unknown>) => void } }).useAuthStore;
const store = () => useSupplierStore.getState();
const pushed = () => mockPush.mock.calls[0][0] as PushPayload;

const supplier: Supplier = {
  id: 's1',
  name: 'Örnek Tekstil',
  contactName: null,
  phone: null,
  email: null,
  address: null,
  taxOffice: null,
  taxNumber: null,
  note: null,
  createdAt: '2026-12-01T00:00:00.000Z',
  archivedAt: null,
};
const server = (suppliers: Supplier[] = [supplier], links: [string, string][] = []) => ({ suppliers, brandSupplierIds: new Map(links) });
const none = { add: [], remove: [] };

beforeEach(() => {
  jest.clearAllMocks();
  mockKv.clear();
  setReadOnlyMode(false);
  auth().setState({ phase: 'ready', access: { kind: 'open' }, status: { role: 'owner', companyId: 'f1' } });
  store().clear();
  mockList.mockResolvedValue(server());
  mockPush.mockResolvedValue(null);
  mockUnsent.mockReturnValue(false);
});

it('çevrimdışı: saklanan liste açılışta okunur, hata listeyi silmez; yazma yapılmaz', async () => {
  await store().refresh();
  useSupplierStore.setState({ data: null, company: null, error: null }); // uygulama yeniden açıldı
  mockList.mockRejectedValue(new RemoteFailure('network', 'yok'));
  await store().refresh();
  expect(store().error).toBe('network');
  expect(store().data?.suppliers).toEqual([supplier]);

  mockPush.mockResolvedValue('network');
  await expect(store().setArchived(supplier, '2026-12-30T00:00:00.000Z')).resolves.toBe('network');
  expect(store().data?.suppliers[0].archivedAt).toBeNull();
});

it('başka firma saklanan listeyi görmez', async () => {
  await store().refresh();
  auth().setState({ status: { role: 'owner', companyId: 'f2' } });
  store().load();
  expect(store().data).toBeNull();
});

it('tedarikçi ve marka bağları tek yükte; markadan yalnız id ve supplier_id gider', async () => {
  mockList.mockResolvedValue(server([supplier], [['b1', 's1'], ['b2', 'baska']]));
  await store().refresh();
  const next = { ...supplier, phone: '0500 000 00 00' };
  await expect(store().save(next, supplier, { add: ['b2'], remove: ['b1'] })).resolves.toBeNull();
  expect(pushed().tables).toEqual({
    suppliers: [{ id: 's1', phone: '0500 000 00 00' }],
    brands: [
      { id: 'b2', supplier_id: 's1' },
      { id: 'b1', supplier_id: null },
    ],
  });
  expect(mockSyncNow).toHaveBeenCalled();
});

it('değişiklik yoksa hiçbir şey gönderilmez', async () => {
  await store().refresh();
  await expect(store().save(supplier, supplier, none)).resolves.toBe('unchanged');
  expect(mockPush).not.toHaveBeenCalled();
});

it('ret başarı sayılmaz: liste değişmez, sunucudaki hâl yeniden okunur', async () => {
  await store().refresh();
  mockList.mockClear();
  mockPush.mockResolvedValue('rejected');
  await expect(store().save({ ...supplier, name: 'Yeni Ad' }, supplier, none)).resolves.toBe('rejected');
  expect(store().data?.suppliers[0].name).toBe('Örnek Tekstil');
  expect(mockSyncNow).not.toHaveBeenCalled();
  expect(mockList).toHaveBeenCalled();
});

it('gitmemiş marka: önce senkron beklenir, gitmezse kayıt durur', async () => {
  await store().refresh();
  mockUnsent.mockReturnValue(true);
  await expect(store().save(supplier, supplier, { add: ['b1'], remove: [] })).resolves.toBe('brand_pending');
  expect(mockSync).toHaveBeenCalled();
  expect(mockPush).not.toHaveBeenCalled();

  mockUnsent.mockReturnValueOnce(true).mockReturnValue(false);
  await expect(store().save(supplier, supplier, { add: ['b1'], remove: [] })).resolves.toBeNull();
  expect(pushed().tables).toEqual({ brands: [{ id: 'b1', supplier_id: 's1' }] });
});

it('markası olan silinmez; olmayan silinince listeden kalkar', async () => {
  mockList.mockResolvedValue(server([supplier], [['b1', 's1']]));
  await store().refresh();
  await expect(store().remove(supplier)).resolves.toBe('rejected');
  expect(mockPush).not.toHaveBeenCalled();

  mockList.mockResolvedValue(server([supplier]));
  await store().refresh();
  mockList.mockResolvedValue(server([]));
  await expect(store().remove(supplier)).resolves.toBeNull();
  expect(store().data?.suppliers).toEqual([]);
});

it('salt okunur hesap ve çalışan yazamaz', async () => {
  await store().refresh();
  setReadOnlyMode(true);
  await expect(store().save({ ...supplier, name: 'X' }, supplier, none)).resolves.toBe('forbidden');
  setReadOnlyMode(false);
  auth().setState({ status: { role: 'staff', companyId: 'f1' } });
  await expect(store().remove(supplier)).resolves.toBe('forbidden');
  expect(mockPush).not.toHaveBeenCalled();
});

it('Çıkış Yap siler; yoldaki okuma geri yazamaz', async () => {
  await store().refresh();
  let release!: () => void;
  mockList.mockReturnValue(new Promise((resolve) => (release = () => resolve(server()))));
  const reading = store().refresh();
  store().clear();
  release();
  await reading;
  expect(store().data).toBeNull();
  expect([...mockKv.keys()]).toEqual([]);
});
