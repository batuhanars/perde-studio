import { pushRegistered, readPushRecord } from '../notifications/pushState';
import { releaseBeforeSignOut, resetPushStoreForTests, usePushStore } from './pushStore';

// Anlık bildirim kaydı (contract ANDROID_TELEFON §6g): gerçek depo mantığı, sahte cihaz ve sunucu.

jest.mock('../remote/config', () => ({ AUTH_ENABLED: true, isRemoteConfigured: () => true }));
const mockKv = new Map<string, string>();
jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: {
    getItemSync: (key: string) => mockKv.get(key) ?? null,
    setItemSync: (key: string, value: string) => void mockKv.set(key, value),
    removeItemSync: (key: string) => void mockKv.delete(key),
  },
}));
let mockAuth: { phase: string; status: { memberId: string } | null } = { phase: 'ready', status: { memberId: 'm1' } };
jest.mock('./authStore', () => ({ useAuthStore: { getState: () => mockAuth } }));

const mockDevice = {
  pushPermission: jest.fn(),
  requestPushPermission: jest.fn(),
  devicePushToken: jest.fn(),
  discardDevicePushToken: jest.fn(),
};
jest.mock('../notifications/pushDevice', () => ({
  pushPermission: () => mockDevice.pushPermission(),
  requestPushPermission: () => mockDevice.requestPushPermission(),
  devicePushToken: () => mockDevice.devicePushToken(),
  discardDevicePushToken: () => mockDevice.discardDevicePushToken(),
}));
const mockSubscribe = jest.fn();
const mockUnsubscribe = jest.fn();
jest.mock('../remote/push', () => ({
  subscribePushDevice: (token: string) => mockSubscribe(token),
  unsubscribePushDevice: (token: string) => mockUnsubscribe(token),
}));
const mockSyncReminders = jest.fn(async () => {});
jest.mock('../notifications/reminderScheduler', () => ({ syncReminders: () => mockSyncReminders() }));

beforeEach(() => {
  jest.useFakeTimers().setSystemTime(Date.parse('2026-12-29T09:00:00Z'));
  mockKv.clear();
  mockAuth = { phase: 'ready', status: { memberId: 'm1' } };
  mockDevice.pushPermission.mockReset().mockResolvedValue('granted');
  mockDevice.requestPushPermission.mockReset().mockResolvedValue(true);
  mockDevice.devicePushToken.mockReset().mockResolvedValue('jeton-1');
  mockDevice.discardDevicePushToken.mockReset().mockResolvedValue(true);
  mockSubscribe.mockReset().mockResolvedValue(undefined);
  mockUnsubscribe.mockReset().mockResolvedValue(undefined);
  mockSyncReminders.mockClear();
  resetPushStoreForTests();
});
afterEach(() => jest.useRealTimers());

const store = () => usePushStore.getState();

it('seçim yapılmadan kayıt alınmaz', async () => {
  await store().sync();
  expect(store().choice).toBeNull();
  expect(mockDevice.devicePushToken).not.toHaveBeenCalled();
});

it('izin daha önce verilmiş olsa da kendiliğinden açılmaz', async () => {
  await store().sync();
  await store().sync();
  expect(store().registered).toBe(false);
  expect(mockDevice.requestPushPermission).not.toHaveBeenCalled();
  expect(mockSubscribe).not.toHaveBeenCalled();
});

it('açınca kaydeder ve yerel hatırlatmayı yeniler; aynı gün bir daha yazmaz', async () => {
  await store().enable();
  expect(mockSubscribe).toHaveBeenCalledWith('jeton-1');
  expect(store()).toMatchObject({ choice: 'on', registered: true, permission: 'granted' });
  expect(pushRegistered()).toBe(true);
  expect(mockSyncReminders).toHaveBeenCalledTimes(1);

  await store().sync();
  expect(mockSubscribe).toHaveBeenCalledTimes(1);

  mockDevice.devicePushToken.mockResolvedValue('jeton-2'); // kayıt değişti
  await store().sync();
  expect(mockSubscribe).toHaveBeenLastCalledWith('jeton-2');

  jest.setSystemTime(Date.parse('2026-12-30T09:00:00Z'));
  await store().sync();
  expect(mockSubscribe).toHaveBeenCalledTimes(3);

  mockAuth = { phase: 'ready', status: { memberId: 'm2' } };
  await store().sync();
  expect(mockSubscribe).toHaveBeenCalledTimes(4);
});

it('sunucuya yazılamazsa kayıtlı sayılmaz, sonraki turda yeniden dener', async () => {
  mockSubscribe.mockRejectedValueOnce(new Error('ag yok'));
  await store().enable();
  expect(store().registered).toBe(false);
  expect(pushRegistered()).toBe(false);
  await store().sync();
  expect(store().registered).toBe(true);
});

it('izin verilmezse seçim kalır, kayıt alınmaz; izin açılınca kaydedilir', async () => {
  mockDevice.requestPushPermission.mockResolvedValue(false);
  mockDevice.pushPermission.mockResolvedValue('denied');
  await store().enable();
  expect(store()).toMatchObject({ choice: 'on', permission: 'denied', registered: false });
  expect(mockDevice.devicePushToken).not.toHaveBeenCalled();

  mockDevice.pushPermission.mockResolvedValue('granted');
  await store().sync();
  expect(store().registered).toBe(true);
});

it('Şimdi Değil: kart bir daha çıkmaz, kayıt alınmaz', async () => {
  await store().dismiss();
  await store().sync();
  expect(store().choice).toBe('off');
  expect(mockDevice.devicePushToken).not.toHaveBeenCalled();
});

it('kapatınca sunucudan ve cihazdan siler, yerel hatırlatma geri gelir', async () => {
  await store().enable();
  await store().disable();
  expect(mockUnsubscribe).toHaveBeenCalledWith('jeton-1');
  expect(mockDevice.discardDevicePushToken).toHaveBeenCalled();
  expect(store()).toMatchObject({ choice: 'off', registered: false });
  expect(pushRegistered()).toBe(false);
  expect(mockSyncReminders).toHaveBeenCalledTimes(2);
});

it('çıkışta internet yoksa cihaz kaydını sonra geçersiz kılar', async () => {
  await store().enable();
  mockUnsubscribe.mockRejectedValue(new Error('ag yok'));
  mockDevice.discardDevicePushToken.mockResolvedValue(false);
  await releaseBeforeSignOut();
  expect(readPushRecord()).toMatchObject({ choice: null, token: null, stale: true });

  mockAuth = { phase: 'signedOut', status: null };
  mockDevice.discardDevicePushToken.mockResolvedValue(true);
  await store().sync();
  expect(readPushRecord().stale).toBe(false);
});

it('kaydı olmayan cihazda çıkış hiçbir çağrı yapmaz', async () => {
  await releaseBeforeSignOut();
  expect(mockUnsubscribe).not.toHaveBeenCalled();
  expect(mockDevice.discardDevicePushToken).not.toHaveBeenCalled();
});

it('cihaz kaydı alınamazsa (Firebase yok) sessizce kapalı kalır', async () => {
  mockDevice.devicePushToken.mockRejectedValue(new Error('no firebase'));
  await expect(store().enable()).resolves.toBeUndefined();
  expect(store().registered).toBe(false);
});
