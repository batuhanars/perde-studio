import { useSyncStore } from '../../store/syncStore';
import { BACKUP_INTRO_TEXT, BACKUP_UNSENT_TEXT } from '../backup/backupTexts';
import { SyncPanel } from './SyncPanel';
import { hasUnsentData } from './syncTexts';

// react-test-renderer tip paketi projede yok (yeni paket eklenmez); jest-expo ile gelir.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { act, create } = require('react-test-renderer');

let mockBusy: 'backup' | null = null;
jest.mock('../backup/useBackupActions', () => ({
  useBackupActions: () => ({ busy: mockBusy, takeBackup: () => {}, restoreBackup: () => {} }),
}));
jest.mock('../../persistence/rejectionLookup', () => ({ readRejectionLookup: () => null }));
jest.mock('../../persistence/startPersistence', () => ({ getAppDb: () => null }));

const CLEAN = { pendingOrderCount: 0, pendingCustomerCount: 0, pendingSettings: false, rejectionCount: 0, awaitingInitialUpload: false };

describe('hasUnsentData', () => {
  it('her şey gitmişse yok', () => {
    expect(hasUnsentData(CLEAN)).toBe(false);
  });

  it.each([
    ['bekleyen iş', { pendingOrderCount: 1 }],
    ['bekleyen müşteri', { pendingCustomerCount: 2 }],
    ['bekleyen ayar', { pendingSettings: true }],
    ['reddedilen değişiklik', { rejectionCount: 1 }],
    ['ilk yükleme bekliyor', { awaitingInitialUpload: true }],
  ])('%s varsa var', (_name, extra) => {
    expect(hasUnsentData({ ...CLEAN, ...extra })).toBe(true);
  });
});

describe('SyncPanel yedek bölümü', () => {
  let tree: ReturnType<typeof create>;
  const panel = (visible: boolean) => <SyncPanel visible={visible} onClose={() => {}} />;
  const render = (visible: boolean) => act(() => tree.update(panel(visible)));
  const pending = (count: number) => act(() => useSyncStore.setState({ pendingOrderCount: count }));
  const texts = (): string[] =>
    tree.root.findAll((node: { type: unknown }) => node.type === 'Text').map((node: { props: { children: unknown } }) => String(node.props.children));
  const backupShown = () => texts().includes('Yedek Al');

  beforeEach(() => {
    mockBusy = null;
    useSyncStore.setState({ pendingOrderCount: 0, pendingCustomerCount: 0, pendingSettings: false, rejections: [], awaitingInitialUpload: false });
    act(() => {
      tree = create(panel(true));
    });
  });

  afterEach(() => act(() => tree.unmount()));

  it('gönderilmemiş kayıt yoksa bölüm yok', () => {
    expect(backupShown()).toBe(false);
  });

  it('varsa yeni metinle çizilir; yedek yaşı ve eski açıklama yok', () => {
    pending(1);
    expect(backupShown()).toBe(true);
    expect(texts()).toContain(BACKUP_UNSENT_TEXT);
    expect(texts()).not.toContain(BACKUP_INTRO_TEXT);
    expect(texts().join(' ')).not.toMatch(/Son yedek|Henüz yedek|zamanı geldi/);
  });

  it('panel açıkken göründüyse kapanana kadar kalır, yeniden açılınca yoktur', () => {
    pending(1);
    pending(0);
    expect(backupShown()).toBe(true);
    render(false);
    render(true);
    expect(backupShown()).toBe(false);
  });

  it('yedek akışı sürerken kalkmaz', () => {
    pending(1);
    mockBusy = 'backup';
    render(false);
    pending(0);
    render(true);
    expect(texts()).toContain('Hazırlanıyor…');
  });
});
