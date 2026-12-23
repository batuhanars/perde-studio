import { syncThenClaim } from './syncThenReclaim';

// Tablet Canlı B2-4: şeritteki "Yenile" önce eşitler, sonra claim eder; çift basış ikinci tur açmaz.

const mockLog: string[] = [];
let mockSync: () => Promise<void> = async () => {};
jest.mock('./syncStore', () => ({ useSyncStore: { getState: () => ({ syncNow: () => mockSync() }) } }));
jest.mock('./editHoldStore', () => ({
  useEditHoldStore: { getState: () => ({ claim: async (orderId: string) => void mockLog.push(`claim:${orderId}`) }) },
}));
// Özet ekranındaki şeritte sipariş seçili olmayabilir: seçime bakılmaz.
jest.mock('./measurementStore', () => ({ useMeasurementStore: { getState: () => ({ selectedOrderId: null }) } }));

beforeEach(() => {
  mockLog.length = 0;
});

it('eşitleme bitmeden claim yok; bekleyen basışa ikinci tur açılmaz, bitince yeniden basılabilir', async () => {
  let release: () => void = () => {};
  mockSync = () => {
    mockLog.push('sync');
    return new Promise<void>((resolve) => (release = resolve));
  };
  const first = syncThenClaim('o1');
  const second = syncThenClaim('o1');
  await Promise.resolve();
  expect(mockLog).toEqual(['sync']);
  release();
  await Promise.all([first, second]);
  expect(mockLog).toEqual(['sync', 'claim:o1']);

  const third = syncThenClaim('o1');
  release();
  await third;
  expect(mockLog).toEqual(['sync', 'claim:o1', 'sync', 'claim:o1']);
});

it('eşitleme başarısızsa (internet yok) claim yine denenir', async () => {
  mockSync = async () => {
    throw new Error('ağ');
  };
  await syncThenClaim('o1');
  expect(mockLog).toEqual(['claim:o1']);
});
