import type { AccountStatus } from '@shared/domain/accountAccess';
import { RemoteFailure } from '../remote/errors';

let mockEnabled = true;
let mockConfigured = true;
jest.mock('../remote/config', () => ({
  get AUTH_ENABLED() {
    return mockEnabled;
  },
  isRemoteConfigured: () => mockConfigured,
}));

const mockKv = new Map<string, string>();
const mockKvSet = jest.fn((key: string, value: string) => {
  mockKv.set(key, value);
});
jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: {
    getItemSync: (key: string) => mockKv.get(key) ?? null,
    setItemSync: (key: string, value: string) => mockKvSet(key, value),
    removeItemSync: (key: string) => {
      mockKv.delete(key);
    },
  },
}));

const mockFetchStatus = jest.fn();
jest.mock('../remote/accountStatus', () => ({ fetchAccountStatus: () => mockFetchStatus() }));

let mockHasSession = true;
let mockSignedOutHandler: (() => void) | null = null;
const mockRemoteSignIn = jest.fn();
const mockSignOutLocal = jest.fn(async () => {});
const mockOnSignedOut = jest.fn((cb: () => void) => {
  mockSignedOutHandler = cb;
  return () => {};
});
const mockHasStored = jest.fn(async () => mockHasSession);
const mockUpdatePassword = jest.fn();
const mockRequestReset = jest.fn();
const mockGetStoredEmail = jest.fn(async () => 'usta@ornek.com');
jest.mock('../remote/auth', () => ({
  signIn: (...args: unknown[]) => mockRemoteSignIn(...args),
  signOutLocal: () => mockSignOutLocal(),
  onSignedOut: (cb: () => void) => mockOnSignedOut(cb),
  hasStoredSession: () => mockHasStored(),
  updatePassword: (...args: unknown[]) => mockUpdatePassword(...args),
  requestPasswordReset: (...args: unknown[]) => mockRequestReset(...args),
  getStoredEmail: () => mockGetStoredEmail(),
}));

const mockReportDevice = jest.fn(async () => {});
const mockResetDeviceReport = jest.fn();
jest.mock('../remote/reportDevice', () => ({
  reportDeviceOnce: () => mockReportDevice(),
  resetDeviceReport: () => mockResetDeviceReport(),
}));

import { useAuthStore } from './authStore';
import { isReadOnlyMode } from './writeGate';

function status(overrides: Partial<AccountStatus> = {}): AccountStatus {
  return {
    memberId: 'm1',
    fullName: 'Ayşe Usta',
    role: 'owner',
    active: true,
    companyId: 'c1',
    companyName: 'Usta Perde',
    subscriptionEndsOn: '2099-01-01',
    serverNow: new Date().toISOString(),
    ...overrides,
  };
}

const INITIAL = useAuthStore.getState();

beforeEach(() => {
  jest.clearAllMocks();
  mockKv.clear();
  mockEnabled = true;
  mockConfigured = true;
  mockHasSession = true;
  mockFetchStatus.mockReset();
  mockRemoteSignIn.mockReset();
  useAuthStore.setState({ ...INITIAL, phase: 'checking', status: null, access: null, email: null }, true);
});

describe('authStore cihaz bilgisi (Cihaz Bilgisi §3)', () => {
  it('açılışta durum yenilenince bildirilir', async () => {
    mockFetchStatus.mockResolvedValue(status());
    await useAuthStore.getState().bootstrap();
    expect(mockReportDevice).toHaveBeenCalledTimes(1);
  });

  it('girişten sonra bildirilir', async () => {
    mockFetchStatus.mockResolvedValue(status());
    mockRemoteSignIn.mockResolvedValue(undefined);
    await useAuthStore.getState().signIn('usta@ornek.com', 'parola');
    expect(mockReportDevice).toHaveBeenCalledTimes(1);
  });

  it('oturum yokken bildirilmez', async () => {
    mockHasSession = false;
    await useAuthStore.getState().bootstrap();
    expect(mockReportDevice).not.toHaveBeenCalled();
  });

  it('bildirim hatası açılışı bozmaz ve beklenmez', async () => {
    mockFetchStatus.mockResolvedValue(status());
    mockReportDevice.mockReturnValueOnce(new Promise<void>(() => {}));
    await useAuthStore.getState().bootstrap();
    expect(useAuthStore.getState().phase).toBe('ready');
  });

  it('çıkışta bayrak sıfırlanır', async () => {
    mockFetchStatus.mockResolvedValue(status());
    await useAuthStore.getState().bootstrap();
    await useAuthStore.getState().completeSignOut();
    expect(mockResetDeviceReport).toHaveBeenCalled();
  });
});

describe('authStore.bootstrap', () => {
  it('oturum yoksa signedOut', async () => {
    mockHasSession = false;
    await useAuthStore.getState().bootstrap();
    expect(useAuthStore.getState().phase).toBe('signedOut');
    expect(mockFetchStatus).not.toHaveBeenCalled();
  });

  it('başarılı çağrıda ready, önbelleğe yazar', async () => {
    mockFetchStatus.mockResolvedValue(status());
    await useAuthStore.getState().bootstrap();
    const state = useAuthStore.getState();
    expect(state.phase).toBe('ready');
    expect(state.access).toEqual({ kind: 'open' });
    expect(mockKv.has('perde.auth.status')).toBe(true);
  });

  it('ağ hatasında önbellekle ready olur, oturum düşmez', async () => {
    mockFetchStatus.mockResolvedValueOnce(status());
    await useAuthStore.getState().bootstrap();
    mockFetchStatus.mockRejectedValueOnce(new RemoteFailure('network'));
    await useAuthStore.getState().refresh();
    const state = useAuthStore.getState();
    expect(state.phase).toBe('ready');
    expect(state.status?.companyId).toBe('c1');
    expect(mockSignOutLocal).not.toHaveBeenCalled();
  });

  it('ağ hatası ve önbellek yoksa signedOut', async () => {
    mockFetchStatus.mockRejectedValue(new RemoteFailure('network'));
    await useAuthStore.getState().bootstrap();
    expect(useAuthStore.getState().phase).toBe('signedOut');
  });

  it('çevrimdışıyken zaman geçince önbellekle salt okunura düşer', async () => {
    const T0 = Date.parse('2026-12-10T12:00:00+03:00');
    const nowSpy = jest.spyOn(Date, 'now').mockReturnValue(T0);
    mockFetchStatus.mockResolvedValueOnce(status({ subscriptionEndsOn: '2026-12-10', serverNow: new Date(T0).toISOString() }));
    await useAuthStore.getState().bootstrap();
    expect(useAuthStore.getState().access).toEqual({ kind: 'warning', daysLeft: 0 });
    nowSpy.mockReturnValue(T0 + 9 * 86_400_000);
    mockFetchStatus.mockRejectedValueOnce(new RemoteFailure('network'));
    await useAuthStore.getState().refresh();
    nowSpy.mockRestore();
    expect(useAuthStore.getState().access).toEqual({ kind: 'readOnly' });
  });

  it('SIGNED_OUT olayında signedOut, status önbelleği silinir, boundCompanyId kalır', async () => {
    mockRemoteSignIn.mockResolvedValue(undefined);
    mockFetchStatus.mockResolvedValue(status());
    await useAuthStore.getState().bootstrap();
    await useAuthStore.getState().signIn('a@b.c', 'x');
    expect(mockKv.get('perde.auth.boundCompanyId')).toBe('c1');
    mockSignedOutHandler?.();
    expect(useAuthStore.getState().phase).toBe('signedOut');
    expect(mockKv.has('perde.auth.status')).toBe(false);
    expect(mockKv.get('perde.auth.boundCompanyId')).toBe('c1');
  });

  it('URL/KEY eksikse configError', async () => {
    mockConfigured = false;
    await useAuthStore.getState().bootstrap();
    expect(useAuthStore.getState().phase).toBe('configError');
  });
});

describe('açılışta ağı beklememe ve zaman sınırı', () => {
  const T0 = Date.parse('2026-12-10T12:00:00+03:00');

  function seedCache(overrides: Partial<AccountStatus> = {}) {
    mockKv.set(
      'perde.auth.status',
      JSON.stringify({ status: status({ subscriptionEndsOn: '2026-12-31', serverNow: new Date(T0).toISOString(), ...overrides }), deviceNowAtFetch: T0 }),
    );
  }

  beforeEach(() => {
    jest.useFakeTimers({ now: T0 });
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it('önbellek varken fetch asılı olsa da bootstrap hemen ready olur', async () => {
    seedCache();
    mockFetchStatus.mockReturnValue(new Promise(() => {}));
    await useAuthStore.getState().bootstrap();
    expect(useAuthStore.getState().phase).toBe('ready');
    expect(useAuthStore.getState().access).toEqual({ kind: 'open' });
    await jest.advanceTimersByTimeAsync(8000); // asılı isteği zaman sınırıyla boşalt
  });

  it('arka plan yenilemesi kilitli durum getirince access locked olur', async () => {
    seedCache();
    let resolveFetch: (value: AccountStatus) => void = () => {};
    mockFetchStatus.mockReturnValue(new Promise<AccountStatus>((resolve) => (resolveFetch = resolve)));
    await useAuthStore.getState().bootstrap();
    expect(useAuthStore.getState().access).toEqual({ kind: 'open' });
    resolveFetch(status({ active: false, serverNow: new Date(T0).toISOString() }));
    await jest.advanceTimersByTimeAsync(0);
    expect(useAuthStore.getState().access).toEqual({ kind: 'locked', reason: 'inactive' });
  });

  it('önbellek yokken bootstrap fetch sonucunu bekler', async () => {
    let resolveFetch: (value: AccountStatus) => void = () => {};
    mockFetchStatus.mockReturnValue(new Promise<AccountStatus>((resolve) => (resolveFetch = resolve)));
    let done = false;
    const pending = useAuthStore.getState().bootstrap().then(() => {
      done = true;
    });
    await jest.advanceTimersByTimeAsync(1000);
    expect(done).toBe(false);
    expect(useAuthStore.getState().phase).toBe('checking');
    resolveFetch(status({ serverNow: new Date(T0).toISOString() }));
    await pending;
    expect(useAuthStore.getState().phase).toBe('ready');
  });

  it('zaman sınırı: fetch 8 sn içinde dönmezse çevrimdışı yolu çalışır', async () => {
    mockFetchStatus.mockReturnValue(new Promise(() => {}));
    let done = false;
    const pending = useAuthStore.getState().bootstrap().then(() => {
      done = true;
    });
    await jest.advanceTimersByTimeAsync(7999);
    expect(done).toBe(false);
    await jest.advanceTimersByTimeAsync(1);
    await pending;
    expect(done).toBe(true);
    expect(useAuthStore.getState().phase).toBe('signedOut'); // önbellek yok: çevrimdışı yolun sonucu
    expect(jest.getTimerCount()).toBe(0); // zamanlayıcı sızıntısı yok
  });

  it('zaman sınırı önbellekli refresh için de geçerli, oturum düşmez', async () => {
    seedCache();
    mockFetchStatus.mockReturnValue(new Promise(() => {}));
    await useAuthStore.getState().bootstrap();
    await jest.advanceTimersByTimeAsync(8000);
    expect(useAuthStore.getState().phase).toBe('ready');
    mockFetchStatus.mockReturnValue(new Promise(() => {}));
    let done = false;
    const pending = useAuthStore.getState().refresh().then(() => {
      done = true;
    });
    await jest.advanceTimersByTimeAsync(8000);
    await pending;
    expect(done).toBe(true);
    expect(mockSignOutLocal).not.toHaveBeenCalled();
  });

  it('arka plan ve öne geliş yenilemesi çakışırsa tek istek atılır', async () => {
    seedCache();
    mockFetchStatus.mockReturnValue(new Promise(() => {}));
    await useAuthStore.getState().bootstrap();
    void useAuthStore.getState().refresh();
    expect(mockFetchStatus).toHaveBeenCalledTimes(1);
    await jest.advanceTimersByTimeAsync(8000);
  });
});

describe('authStore.email', () => {
  it('ready olunca e-posta depodan yüklenir, çıkışta silinir', async () => {
    mockFetchStatus.mockResolvedValue(status());
    await useAuthStore.getState().bootstrap();
    await Promise.resolve();
    expect(useAuthStore.getState().email).toBe('usta@ornek.com');
    mockSignedOutHandler?.();
    expect(useAuthStore.getState().email).toBeNull();
  });
});

describe('clockHighWater', () => {
  const T0 = Date.parse('2026-12-10T12:00:00+03:00');
  const DAY = 86_400_000;
  const HW = 'perde.auth.clockHighWater';

  afterEach(() => jest.restoreAllMocks());

  it('high-water ileride kayıtlıyken başarılı refresh açar ve high-water çekim anına iner', async () => {
    mockKv.set(HW, String(T0 + 30 * DAY));
    jest.spyOn(Date, 'now').mockReturnValue(T0);
    mockFetchStatus.mockResolvedValue(status({ subscriptionEndsOn: '2026-12-31', serverNow: new Date(T0).toISOString() }));
    await useAuthStore.getState().bootstrap();
    expect(useAuthStore.getState().access).toEqual({ kind: 'open' });
    expect(mockKv.get(HW)).toBe(String(T0));
  });

  it('çevrimdışı ve saat geri alınmış: tahmin geri gitmez, bitiş ve tolerans geçmişse salt okunur', async () => {
    const nowSpy = jest.spyOn(Date, 'now').mockReturnValue(T0);
    mockFetchStatus.mockResolvedValueOnce(status({ subscriptionEndsOn: '2026-12-11', serverNow: new Date(T0).toISOString() }));
    await useAuthStore.getState().bootstrap();
    nowSpy.mockReturnValue(T0 + 9 * DAY); // saat ilerledi, bitiş ve tolerans geçti
    mockFetchStatus.mockRejectedValueOnce(new RemoteFailure('network'));
    await useAuthStore.getState().refresh();
    expect(useAuthStore.getState().access).toEqual({ kind: 'readOnly' });
    nowSpy.mockReturnValue(T0); // saat geri alındı
    mockFetchStatus.mockRejectedValueOnce(new RemoteFailure('network'));
    await useAuthStore.getState().refresh();
    expect(mockKv.get(HW)).toBe(String(T0 + 9 * DAY));
    expect(useAuthStore.getState().access).toEqual({ kind: 'readOnly' });
  });

  it('çevrimdışı ve saat ileri alınmış: erken salt okunur (kabul edilen bedel)', async () => {
    const nowSpy = jest.spyOn(Date, 'now').mockReturnValue(T0);
    mockFetchStatus.mockResolvedValueOnce(status({ subscriptionEndsOn: '2026-12-20', serverNow: new Date(T0).toISOString() }));
    await useAuthStore.getState().bootstrap();
    nowSpy.mockReturnValue(T0 + 30 * DAY);
    mockFetchStatus.mockRejectedValueOnce(new RemoteFailure('network'));
    await useAuthStore.getState().refresh();
    expect(useAuthStore.getState().access).toEqual({ kind: 'readOnly' });
  });
});

describe('authStore.signIn', () => {
  it('ilk girişte boundCompanyId yazılır, ready', async () => {
    mockRemoteSignIn.mockResolvedValue(undefined);
    mockFetchStatus.mockResolvedValue(status());
    const result = await useAuthStore.getState().signIn('a@b.c', 'x');
    expect(result).toEqual({ ok: true });
    expect(mockKv.get('perde.auth.boundCompanyId')).toBe('c1');
    expect(useAuthStore.getState().phase).toBe('ready');
  });

  it('firmasız hesap reddedilir, oturum kapatılır', async () => {
    mockRemoteSignIn.mockResolvedValue(undefined);
    mockFetchStatus.mockResolvedValue(null);
    const result = await useAuthStore.getState().signIn('a@b.c', 'x');
    expect(result).toEqual({ ok: false, error: 'no_company' });
    expect(mockSignOutLocal).toHaveBeenCalled();
    expect(mockKv.has('perde.auth.boundCompanyId')).toBe(false);
  });

  it('başka firmanın hesabı reddedilir, oturum kapatılır, bağ değişmez', async () => {
    mockKv.set('perde.auth.boundCompanyId', 'c1');
    mockRemoteSignIn.mockResolvedValue(undefined);
    mockFetchStatus.mockResolvedValue(status({ companyId: 'c2' }));
    const result = await useAuthStore.getState().signIn('a@b.c', 'x');
    expect(result).toEqual({ ok: false, error: 'other_company' });
    expect(mockSignOutLocal).toHaveBeenCalled();
    expect(mockKv.get('perde.auth.boundCompanyId')).toBe('c1');
    expect(useAuthStore.getState().phase).not.toBe('ready');
  });

  it('aynı firma tekrar girebilir', async () => {
    mockKv.set('perde.auth.boundCompanyId', 'c1');
    mockRemoteSignIn.mockResolvedValue(undefined);
    mockFetchStatus.mockResolvedValue(status());
    expect(await useAuthStore.getState().signIn('a@b.c', 'x')).toEqual({ ok: true });
  });

  it('hata türleri: parola yanlış, ağ yok, bilinmeyen', async () => {
    mockRemoteSignIn.mockRejectedValueOnce(new RemoteFailure('invalid_credentials'));
    expect(await useAuthStore.getState().signIn('a@b.c', 'x')).toEqual({ ok: false, error: 'invalid_credentials' });
    mockRemoteSignIn.mockRejectedValueOnce(new RemoteFailure('network'));
    expect(await useAuthStore.getState().signIn('a@b.c', 'x')).toEqual({ ok: false, error: 'network' });
    mockRemoteSignIn.mockRejectedValueOnce(new Error('boom'));
    expect(await useAuthStore.getState().signIn('a@b.c', 'x')).toEqual({ ok: false, error: 'unknown' });
  });
});

describe('authStore.changePassword', () => {
  it('başarıda null, hatada tür döner', async () => {
    mockUpdatePassword.mockResolvedValueOnce(undefined);
    expect(await useAuthStore.getState().changePassword('yeni')).toBeNull();
    mockUpdatePassword.mockRejectedValueOnce(new RemoteFailure('weak_password'));
    expect(await useAuthStore.getState().changePassword('1')).toBe('weak_password');
  });
});

describe('authStore.verifyPassword', () => {
  it('oturumdaki e-postayla doğrular; yanlış parola ve ağ hatası oturumu kapatmaz', async () => {
    mockRemoteSignIn.mockResolvedValueOnce(undefined);
    expect(await useAuthStore.getState().verifyPassword('dogru')).toBeNull();
    expect(mockRemoteSignIn).toHaveBeenLastCalledWith('usta@ornek.com', 'dogru');
    for (const kind of ['invalid_credentials', 'network'] as const) {
      mockRemoteSignIn.mockRejectedValueOnce(new RemoteFailure(kind));
      expect(await useAuthStore.getState().verifyPassword('x')).toBe(kind);
    }
    expect(mockSignOutLocal).not.toHaveBeenCalled();
  });
});

describe('derleme anahtarı kapalı', () => {
  it('bootstrap/refresh/signIn uzak modüle ve depoya dokunmaz', async () => {
    mockEnabled = false;
    await useAuthStore.getState().bootstrap();
    await useAuthStore.getState().refresh();
    await useAuthStore.getState().signIn('a@b.c', 'x');
    expect(mockOnSignedOut).not.toHaveBeenCalled();
    expect(mockHasStored).not.toHaveBeenCalled();
    expect(mockFetchStatus).not.toHaveBeenCalled();
    expect(mockRemoteSignIn).not.toHaveBeenCalled();
    expect(mockSignOutLocal).not.toHaveBeenCalled();
    expect(mockKvSet).not.toHaveBeenCalled();
    expect(mockKv.size).toBe(0);
  });
});

describe('salt okunur bayrağı (W5b)', () => {
  const T0 = Date.parse('2026-12-10T12:00:00+03:00');
  const DAY = 86_400_000;

  afterEach(() => jest.restoreAllMocks());

  it('tolerans bitince bayrak açılır, ödeme onayıyla bir sonraki yenilemede kendiliğinden kapanır', async () => {
    jest.spyOn(Date, 'now').mockReturnValue(T0 + 9 * DAY);
    mockFetchStatus.mockResolvedValueOnce(status({ subscriptionEndsOn: '2026-12-10', serverNow: new Date(T0 + 9 * DAY).toISOString() }));
    await useAuthStore.getState().bootstrap();
    expect(useAuthStore.getState().access).toEqual({ kind: 'readOnly' });
    expect(isReadOnlyMode()).toBe(true);

    mockFetchStatus.mockResolvedValueOnce(status({ subscriptionEndsOn: '2027-01-10', serverNow: new Date(T0 + 9 * DAY).toISOString() }));
    await useAuthStore.getState().refresh();
    expect(useAuthStore.getState().access).toEqual({ kind: 'open' });
    expect(isReadOnlyMode()).toBe(false);
  });

  it('grace tam kullanımdır: bayrak kapalı', async () => {
    jest.spyOn(Date, 'now').mockReturnValue(T0 + 2 * DAY);
    mockFetchStatus.mockResolvedValueOnce(status({ subscriptionEndsOn: '2026-12-10', serverNow: new Date(T0 + 2 * DAY).toISOString() }));
    await useAuthStore.getState().bootstrap();
    expect(useAuthStore.getState().access).toEqual({ kind: 'grace', readOnlyFrom: '2026-12-18' });
    expect(isReadOnlyMode()).toBe(false);
  });

  it('pasif kullanıcı tam kilit, bayrak kapalı', async () => {
    mockFetchStatus.mockResolvedValueOnce(status({ active: false }));
    await useAuthStore.getState().bootstrap();
    expect(useAuthStore.getState().access).toEqual({ kind: 'locked', reason: 'inactive' });
    expect(isReadOnlyMode()).toBe(false);
  });
});

describe('authStore.requestPasswordReset (W5b)', () => {
  beforeEach(() => mockRequestReset.mockReset());

  it('başarı sent döner (kullanıcı yok da uzak modülde başarı sayılır: aynı sonuç)', async () => {
    mockRequestReset.mockResolvedValue(undefined);
    expect(await useAuthStore.getState().requestPasswordReset('a@b.com')).toBe('sent');
    expect(mockRequestReset).toHaveBeenCalledWith('a@b.com');
  });

  it('hız sınırı, ağ yok ve bilinmeyen hata ayrı sonuç verir', async () => {
    mockRequestReset.mockRejectedValueOnce(new RemoteFailure('rate_limited'));
    expect(await useAuthStore.getState().requestPasswordReset('a@b.com')).toBe('rate_limited');
    mockRequestReset.mockRejectedValueOnce(new RemoteFailure('network'));
    expect(await useAuthStore.getState().requestPasswordReset('a@b.com')).toBe('network');
    mockRequestReset.mockRejectedValueOnce(new RemoteFailure('unknown'));
    expect(await useAuthStore.getState().requestPasswordReset('a@b.com')).toBe('unknown');
  });

  it('oturum durumuna dokunmaz', async () => {
    mockRequestReset.mockResolvedValue(undefined);
    const before = useAuthStore.getState().phase;
    await useAuthStore.getState().requestPasswordReset('a@b.com');
    expect(useAuthStore.getState().phase).toBe(before);
  });
});
