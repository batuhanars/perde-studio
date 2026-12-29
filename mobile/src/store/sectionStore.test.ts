const mockSaved = new Map<string, string>();
jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: {
    getItemSync: (key: string) => mockSaved.get(key) ?? null,
    setItemSync: (key: string, value: string) => void mockSaved.set(key, value),
  },
}));

/** Uygulamanın yeniden açılması: modül baştan okunur. */
function reopen() {
  jest.resetModules();
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return (require('./sectionStore') as typeof import('./sectionStore')).useSectionStore;
}

beforeEach(() => mockSaved.clear());

it('kapatılan bölüm uygulama yeniden açılınca kapalı kalır; yeniden dokununca açılır', () => {
  reopen().getState().toggle('today.receivables');
  const store = reopen();
  expect(store.getState().collapsed).toEqual(['today.receivables']);
  store.getState().toggle('today.receivables');
  expect(reopen().getState().collapsed).toEqual([]);
});

it('bozuk kayıtta bütün bölümler açık başlar', () => {
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  mockSaved.set('perde.collapsedSections', '{bozuk');
  expect(reopen().getState().collapsed).toEqual([]);
  expect(warn).toHaveBeenCalled();
});
