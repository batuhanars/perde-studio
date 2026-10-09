import { useCustomerStore } from '../store/customerStore';
import { useMeasurementStore } from '../store/measurementStore';
import type { Db } from './db';
import { openAppDb } from './expoDb';
import { loadAll, type PersistedState } from './loadAll';
import { migrate } from './migrations';
import { createPersister } from './persister';

export type PersistenceStart = { ok: true } | { ok: false; error: unknown };

export interface PersistenceOptions {
  /** Test için: gerçek `openAppDb` yerine verilir. */
  openDb?: () => Db;
  /** K10 uyarısı. Varsayılan `Alert`; test için değiştirilebilir. */
  onSaveFailed?: () => void;
}

let started: PersistenceStart | null = null;
let unsubscribers: (() => void)[] = [];

function currentState(): PersistedState {
  return {
    customers: useCustomerStore.getState().customers,
    orders: useMeasurementStore.getState().orders,
  };
}

function defaultSaveFailedAlert(): void {
  // `react-native` burada tembel yüklenir: bu modül Node testlerinde de import edilir.
  const { Alert } = require('react-native') as typeof import('react-native');
  Alert.alert('Kaydedilemedi', 'Son değişiklik tablete yazılamadı. Bir sonraki değişiklikte yeniden denenecek.');
}

/**
 * Kalıcılığı başlatır (contract §4): aç → migrate → yükle →
 * `createPersister(db, yüklenen)` → hydrate → subscribe. Hydrate'ten ÖNCE
 * yüklenen veriye kurulan persister, hydrate'in kendisini "değişiklik" saymaz.
 *
 * İDEMPOTENT: ikinci çağrı (fast refresh, StrictMode) ikinci bir abonelik
 * açmaz, ilk sonucu döner. Hata (veritabanı açılamadı, migration çöktü)
 * durumunda store'lar BOŞ başlatılmaz (K10); `{ ok: false }` döner, kapı hata
 * ekranını çizer.
 *
 * K10 uyarısı: yazım başarısızsa bir kez `Alert`; başarılı yazım uyarı
 * durumunu sıfırlar, arka arkaya hatalarda tekrarlanmaz. Aynı başarısız durum
 * (referanslar değişmedi) için yeniden denenmez: "bir sonraki DEĞİŞİKLİKTE".
 */
export function startPersistence(options: PersistenceOptions = {}): PersistenceStart {
  if (started !== null) return started;

  const { openDb = openAppDb, onSaveFailed = defaultSaveFailedAlert } = options;

  let loaded: PersistedState;
  let persister: ReturnType<typeof createPersister>;
  try {
    const db = openDb();
    migrate(db);
    loaded = loadAll(db);
    persister = createPersister(db, loaded);
  } catch (error) {
    started = { ok: false, error };
    return started;
  }

  useCustomerStore.getState().hydrateCustomers(loaded.customers);
  useMeasurementStore.getState().hydrateOrders(loaded.orders);

  let warned = false;
  let failedAttempt: PersistedState | null = null;

  const flush = () => {
    const state = currentState();
    if (
      failedAttempt !== null &&
      failedAttempt.customers === state.customers &&
      failedAttempt.orders === state.orders
    ) {
      return; // aynı başarısız durum: yalnız UI değişti, yeniden deneme bir sonraki gerçek değişiklikte
    }

    const result = persister.flush(state);
    if (result.status === 'written') {
      warned = false;
      failedAttempt = null;
    } else if (result.status === 'failed') {
      failedAttempt = state;
      if (!warned) {
        warned = true;
        onSaveFailed();
      }
    }
  };

  unsubscribers = [useCustomerStore.subscribe(flush), useMeasurementStore.subscribe(flush)];

  started = { ok: true };
  return started;
}

/** YALNIZ testler: aboneliği söker ve idempotentlik durumunu sıfırlar. */
export function resetPersistenceForTests(): void {
  for (const unsubscribe of unsubscribers) unsubscribe();
  unsubscribers = [];
  started = null;
}
