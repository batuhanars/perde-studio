import { isSyncMode } from '../../store/syncMode';
import {
  formatSyncTime,
  initialUploadConfirmText,
  locativeSuffix,
  rejectionText,
  staleBarText,
  staleDays,
  SYNC_REMINDER_DAYS,
  syncBar,
  syncPanelLine,
  syncRailLine,
  type SyncLineState,
} from './syncTexts';

jest.mock('../../remote/config', () => ({ AUTH_ENABLED: true, isRemoteConfigured: () => true }));
jest.mock('../../store/authStore', () => ({ useAuthStore: () => 'ready' }));

const NOW = new Date('2026-11-30T12:00:00.000Z'); // İstanbul 15:00

const base: SyncLineState = {
  rejectionCount: 0,
  awaitingInitialUpload: false,
  status: 'idle',
  pendingOrderCount: 0,
  pendingCustomerCount: 0,
  pendingSettings: false,
  lastSuccessAt: '2026-11-30T11:41:00.000Z', // İstanbul 14:41
};

describe('isSyncMode (§1)', () => {
  it('yalnız anahtar açık ve oturum hazırken senkron modu', () => {
    expect(isSyncMode({ authEnabled: false, phase: 'ready' })).toBe(false);
    expect(isSyncMode({ authEnabled: true, phase: 'checking' })).toBe(false);
    expect(isSyncMode({ authEnabled: true, phase: 'signedOut' })).toBe(false);
    expect(isSyncMode({ authEnabled: true, phase: 'configError' })).toBe(false);
    expect(isSyncMode({ authEnabled: true, phase: 'ready' })).toBe(true);
  });
});

describe('formatSyncTime', () => {
  it('bugün SS:DD (İstanbul, UTC+3)', () => {
    expect(formatSyncTime('2026-11-30T11:41:00.000Z', NOW)).toBe('14:41');
  });
  it('bugün değilse GG.AA SS:DD', () => {
    expect(formatSyncTime('2026-11-29T09:05:00.000Z', NOW)).toBe('29.11 12:05');
  });
  it('gün sınırı İstanbul günüyle: UTC 21:30 = ertesi gün 00:30', () => {
    const now = new Date('2026-11-30T21:40:00.000Z'); // İstanbul 01.12 00:40
    expect(formatSyncTime('2026-11-30T21:30:00.000Z', now)).toBe('00:30');
    expect(formatSyncTime('2026-11-30T20:30:00.000Z', now)).toBe('30.11 23:30');
  });
});

describe('syncRailLine (K5 §4.2: kısa metinler ve öncelik)', () => {
  it('güncelleme gerekli en üstte (ret, ilk yükleme, gönderiliyor, bekleyen olsa da)', () => {
    const line = syncRailLine(
      { ...base, status: 'update_required', rejectionCount: 2, awaitingInitialUpload: true, pendingOrderCount: 3 },
      NOW,
    );
    expect(line).toEqual({ text: 'Güncelleme gerekli', tone: 'error' });
  });
  it('ret ikinci', () => {
    const line = syncRailLine({ ...base, rejectionCount: 2, awaitingInitialUpload: true, status: 'syncing', pendingOrderCount: 3 }, NOW);
    expect(line).toEqual({ text: '2 gönderilemedi', tone: 'error' });
  });
  it('ilk yükleme bekliyor', () => {
    expect(syncRailLine({ ...base, awaitingInitialUpload: true, status: 'syncing' }, NOW)).toEqual({ text: 'Henüz gönderilmedi', tone: 'warn' });
  });
  it('gönderiliyor', () => {
    expect(syncRailLine({ ...base, status: 'syncing', pendingOrderCount: 2 }, NOW)).toEqual({ text: 'Gönderiliyor…', tone: 'neutral' });
  });
  it('internet yok + bekleyen: sipariş varsa sayı, yoksa yalnız "İnternet yok"', () => {
    expect(syncRailLine({ ...base, status: 'offline', pendingOrderCount: 1 }, NOW)).toEqual({ text: 'İnternet yok · 1 bekliyor', tone: 'warn' });
    expect(syncRailLine({ ...base, status: 'offline', pendingCustomerCount: 1 }, NOW)).toEqual({ text: 'İnternet yok', tone: 'warn' });
  });
  it('bekleyen: sipariş sayısıyla; müşteri ya da ayar ise sayısız', () => {
    expect(syncRailLine({ ...base, pendingOrderCount: 3 }, NOW)).toEqual({ text: '3 sipariş bekliyor', tone: 'neutral' });
    expect(syncRailLine({ ...base, pendingCustomerCount: 2 }, NOW).text).toBe('Değişiklik bekliyor');
    expect(syncRailLine({ ...base, pendingSettings: true }, NOW).text).toBe('Değişiklik bekliyor');
  });
  it('hata, bekleyen yoksa', () => {
    expect(syncRailLine({ ...base, status: 'error' }, NOW)).toEqual({ text: 'Tekrar denenecek', tone: 'warn' });
  });
  it('internet yok ama bekleyen yok: sıradaki satıra düşer', () => {
    expect(syncRailLine({ ...base, status: 'offline' }, NOW).text).toBe('Gönderildi · 14:41');
  });
  it('hiçbiri: gönderildi; bugün değilse tarihli', () => {
    expect(syncRailLine(base, NOW)).toEqual({ text: 'Gönderildi · 14:41', tone: 'neutral' });
    expect(syncRailLine({ ...base, lastSuccessAt: '2026-11-28T10:00:00.000Z' }, NOW).text).toBe('Gönderildi · 28.11 13:00');
  });
  it('hiç tur tamamlanmadıysa alt satır yok', () => {
    expect(syncRailLine({ ...base, lastSuccessAt: null }, NOW).text).toBeNull();
  });
  it('rail metni kısa kalır (N = 999, en uzun satır 27 karakter; tek satır numberOfLines ile korunur)', () => {
    const states: SyncLineState[] = [
      { ...base, status: 'update_required' },
      { ...base, rejectionCount: 999 },
      { ...base, awaitingInitialUpload: true },
      { ...base, status: 'syncing' },
      { ...base, status: 'offline', pendingOrderCount: 999 },
      { ...base, pendingOrderCount: 999 },
      { ...base, pendingCustomerCount: 999 },
      { ...base, status: 'error' },
      { ...base, lastSuccessAt: '2026-11-28T10:00:00.000Z' },
    ];
    for (const state of states) {
      const text = syncRailLine(state, NOW).text;
      expect(text).not.toBeNull();
      expect((text as string).length).toBeLessThanOrEqual(27);
    }
  });
});

describe('syncPanelLine (uzun metinler, K4c §2 + K5)', () => {
  it('güncelleme gerekli: zorunlu metin, en üstte', () => {
    expect(syncPanelLine({ ...base, status: 'update_required', rejectionCount: 1 }, NOW)).toEqual({
      text: 'Uygulamanın yeni sürümü gerekiyor. Değişiklikleriniz bu tablette duruyor, güncelleyince gönderilecek.',
      tone: 'error',
    });
  });
  it('bugünkü uzun metinler korunur', () => {
    expect(syncPanelLine({ ...base, rejectionCount: 2 }, NOW).text).toBe('2 değişiklik gönderilemedi');
    expect(syncPanelLine({ ...base, awaitingInitialUpload: true }, NOW).text).toBe('Veriler henüz gönderilmedi');
    expect(syncPanelLine({ ...base, status: 'offline', pendingOrderCount: 1 }, NOW).text).toBe('İnternet yok · 1 sipariş bekliyor');
    expect(syncPanelLine({ ...base, status: 'offline', pendingCustomerCount: 1 }, NOW).text).toBe('İnternet yok · değişiklik bekliyor');
    expect(syncPanelLine({ ...base, pendingOrderCount: 3 }, NOW).text).toBe('3 siparişte değişiklik bekliyor');
    expect(syncPanelLine({ ...base, status: 'error' }, NOW).text).toBe('Gönderilemedi, tekrar denenecek');
    expect(syncPanelLine(base, NOW).text).toBe('Gönderildi · 14:41');
  });
});

describe('syncBar (§3 öncelik ve eşik)', () => {
  const idle = { awaitingInitialUpload: false, rejectionCount: 0, oldestPendingAt: null, isOwner: true };
  const ago = (ms: number) => new Date(NOW.getTime() - ms).toISOString();
  const DAY = 86_400_000;

  it('ilk yükleme, 3 günlük bekleyenden önce gelir', () => {
    expect(syncBar({ ...idle, awaitingInitialUpload: true, oldestPendingAt: ago(5 * DAY) }, NOW)).toEqual({ kind: 'initial' });
  });
  it('2 gün 23 saatte şerit yok, 3 günde var', () => {
    expect(syncBar({ ...idle, oldestPendingAt: ago(3 * DAY - 3_600_000) }, NOW)).toBeNull();
    expect(syncBar({ ...idle, oldestPendingAt: ago(3 * DAY) }, NOW)).toEqual({ kind: 'stale', days: 3 });
  });
  it('gün sayısı gerçek değerle metne yansır', () => {
    expect(syncBar({ ...idle, oldestPendingAt: ago(5 * DAY + 1000) }, NOW)).toEqual({ kind: 'stale', days: 5 });
    expect(staleBarText(5)).toBe('5 gündür gönderilmemiş değişiklik var. Bu bilgiler yalnız bu tablette.');
    expect(SYNC_REMINDER_DAYS).toBe(3);
  });
  it('bekleyen yok: şerit yok', () => {
    expect(syncBar(idle, NOW)).toBeNull();
    expect(staleDays(null, NOW)).toBeNull();
  });
  it('ilk yükleme reddedildiyse "Ayrıntı" şeridi', () => {
    expect(syncBar({ ...idle, awaitingInitialUpload: true, rejectionCount: 2 }, NOW)).toEqual({ kind: 'rejected' });
  });
  it('çalışan rolünde "Buluta Gönder" yok, bekleme metni var', () => {
    expect(syncBar({ ...idle, awaitingInitialUpload: true, isOwner: false }, NOW)).toEqual({ kind: 'staff_wait' });
    expect(syncBar({ ...idle, awaitingInitialUpload: true, rejectionCount: 1, isOwner: false }, NOW)).toEqual({ kind: 'staff_wait' });
  });
});

describe('initialUploadConfirmText', () => {
  it('sayılar metne girer', () => {
    expect(initialUploadConfirmText(17, 18)).toBe(
      'Bu tabletteki 17 müşteri ve 18 sipariş firmanızın bulut hesabına gönderilecek. Silinmiş kayıtlar gönderilmez. İnternet bağlantısı gerekir.',
    );
  });
});

describe('rejectionText (§4.1)', () => {
  const none = { orderNumber: null, customerName: null, recordName: null };
  it('not_assignee', () => {
    expect(rejectionText({ reason: 'not_assignee', detail: '' }, { ...none, orderNumber: 12 }).text).toBe('Sipariş #12 başka birine devredildiği için gönderilemedi.');
  });
  it('not_visible', () => {
    expect(rejectionText({ reason: 'not_visible', detail: '' }, { ...none, customerName: 'Ayşe Yılmaz' }).text).toBe('Ayşe Yılmaz artık listenizde olmadığı için gönderilemedi.');
  });
  it('permission', () => {
    expect(rejectionText({ reason: 'permission', detail: '' }, none)).toEqual({ text: 'Bu değişikliği yalnız yönetici yapabilir.', detail: null });
  });

  it('edit_held: tutanın adı metne girer (Web D1 §2d)', () => {
    expect(rejectionText({ reason: 'edit_held', detail: 'Ayşe Yılmaz düzenliyor' }, none)).toEqual({
      text: 'Bu siparişi Ayşe Yılmaz düzenliyor; değişiklikleriniz gönderilmedi.',
      detail: null,
    });
    expect(rejectionText({ reason: 'edit_held', detail: '' }, none).text).toBe('Bu siparişi başkası düzenliyor; değişiklikleriniz gönderilmedi.');
  });
  it('invalid: sipariş, katalog, detay', () => {
    expect(rejectionText({ reason: 'invalid', detail: 'check x' }, { ...none, orderNumber: 6 })).toEqual({
      text: "Sipariş #6'daki bir kayıt sunucuda kabul edilmedi.",
      detail: 'check x',
    });
    expect(rejectionText({ reason: 'invalid', detail: '' }, { ...none, orderNumber: 2 })).toEqual({
      text: "Sipariş #2'deki bir kayıt sunucuda kabul edilmedi.",
      detail: null,
    });
    expect(rejectionText({ reason: 'invalid', detail: 'x' }, { ...none, recordName: 'Taç Venüs' }).text).toBe('Taç Venüs kabul edilmedi.');
  });
  it('silinmiş ya da bulunamayan kayıt: "Bir kayıt"', () => {
    expect(rejectionText({ reason: 'not_assignee', detail: '' }, none).text).toBe('Bir kayıt başka birine devredildiği için gönderilemedi.');
    expect(rejectionText({ reason: 'not_visible', detail: '' }, none).text).toBe('Bir kayıt artık listenizde olmadığı için gönderilemedi.');
    expect(rejectionText({ reason: 'invalid', detail: '' }, none).text).toBe('Bir kayıt sunucuda kabul edilmedi.');
  });
  it('bulunma eki sayının okunuşuna uyar', () => {
    const cases: [number, string][] = [
      [1, 'deki'], [2, 'deki'], [3, 'deki'], [5, 'deki'], [6, 'daki'], [9, 'daki'],
      [10, 'daki'], [20, 'deki'], [30, 'daki'], [40, 'daki'], [50, 'deki'], [60, 'daki'], [100, 'deki'],
    ];
    for (const [n, suffix] of cases) expect(locativeSuffix(n)).toBe(suffix);
  });
});
