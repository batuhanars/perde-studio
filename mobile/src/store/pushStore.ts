import { create } from 'zustand';

import { istanbulDayKey } from '@shared/domain/accountAccess';
import { devicePushToken, discardDevicePushToken, type PushPermission, pushPermission, requestPushPermission } from '../notifications/pushDevice';
import { EMPTY_PUSH_RECORD, pushRegistered, type PushRecord, readPushRecord, writePushRecord } from '../notifications/pushState';
import { syncReminders } from '../notifications/reminderScheduler';
import { AUTH_ENABLED } from '../remote/config';
import { subscribePushDevice, unsubscribePushDevice } from '../remote/push';
import { useAuthStore } from './authStore';

/**
 * Anlık bildirim (contract ANDROID_TELEFON §6g), telefon ve tablet. Kayıt yalnız kullanıcı açınca alınır. İşlemler
 * sıraya girer ve hiçbiri hata fırlatmaz: kayıt kurulamazsa yerel hatırlatma yerinde kalır, sonraki açılışta yeniden denenir.
 */
interface PushStore {
  choice: PushRecord['choice'];
  permission: PushPermission;
  registered: boolean;
  busy: boolean;
  /** Açılışta, öne gelince ve cihaz kaydı değişince; sunucuya günde bir kez yazar. */
  sync: () => Promise<void>;
  enable: () => Promise<void>;
  disable: () => Promise<void>;
  /** Karttaki "Şimdi Değil". */
  dismiss: () => Promise<void>;
}

let queue: Promise<void> = Promise.resolve();

export const usePushStore = create<PushStore>((set) => {
  function save(record: PushRecord): void {
    const was = pushRegistered();
    writePushRecord(record);
    set({ choice: record.choice, registered: pushRegistered() });
    // Yerel hatırlatma sunucununkiyle yer değiştirir.
    if (was !== pushRegistered()) void syncReminders();
  }

  function enqueue(work: () => Promise<void>): Promise<void> {
    queue = queue.then(async () => {
      set({ busy: true });
      try {
        await work();
      } catch (error) {
        console.warn('Bildirim kaydı yapılamadı', error);
      }
      set({ busy: false });
    });
    return queue;
  }

  async function register(): Promise<void> {
    let record = readPushRecord();
    if (record.stale && (await discardDevicePushToken())) record = { ...record, stale: false };
    save(record);
    if (!AUTH_ENABLED) return;
    const permission = await pushPermission();
    set({ permission });
    const { phase, status } = useAuthStore.getState();
    if (record.choice !== 'on' || permission !== 'granted' || phase !== 'ready' || status === null) return;
    const token = await devicePushToken();
    const day = istanbulDayKey(Date.now());
    if (record.token === token && record.member === status.memberId && record.day === day) return;
    await subscribePushDevice(token);
    save({ ...record, token, member: status.memberId, day, stale: false });
  }

  /** Sunucudaki ve cihazdaki kaydı bırakır; internet yoksa cihaz kaydı sonra geçersiz kılınır. */
  async function drop(choice: PushRecord['choice']): Promise<void> {
    const record = readPushRecord();
    let stale = record.stale;
    if (record.token !== null) {
      await unsubscribePushDevice(record.token).catch(() => {});
      stale = !(await discardDevicePushToken());
    }
    save({ ...EMPTY_PUSH_RECORD, choice, stale });
  }

  releaseRunner = () => enqueue(() => drop(null));

  return {
    choice: readPushRecord().choice,
    permission: 'unknown',
    registered: pushRegistered(),
    busy: false,

    sync: () => enqueue(register),

    enable: () =>
      enqueue(async () => {
        if (!AUTH_ENABLED) return;
        await requestPushPermission();
        save({ ...readPushRecord(), choice: 'on' });
        await register();
      }),

    disable: () => enqueue(() => drop('off')),

    dismiss: () => enqueue(async () => save({ ...readPushRecord(), choice: 'off' })),
  };
});

let releaseRunner: () => Promise<void>;

/** Çıkışta (oturum kapanmadan): kayıt silinir, seçim sıfırlanır; sonraki hesaba yeniden sorulur. */
export function releaseBeforeSignOut(): Promise<void> {
  const record = readPushRecord();
  if (record.choice === null && record.token === null) return Promise.resolve();
  return releaseRunner();
}

/** YALNIZ testler. */
export function resetPushStoreForTests(): void {
  queue = Promise.resolve();
  usePushStore.setState({ choice: readPushRecord().choice, permission: 'unknown', registered: pushRegistered(), busy: false });
}
