import { useBackupStore } from '../store/backupStore';
import { useCatalogStore } from '../store/catalogStore';
import { useCustomerStore } from '../store/customerStore';
import { useMeasurementStore } from '../store/measurementStore';
import { deviceText } from '../lib/deviceLayout';
import type { Db } from '@shared/persistence/db';
import { openAppDb } from './expoDb';
import { readLastBackupAt } from './backup';
import { loadAll, loadMaxOrderNumber, type PersistedState } from './loadAll';
import { migrate } from './migrations';
import { createPersister, type Persister } from './persister';

export type PersistenceStart = { ok: true } | { ok: false; error: unknown };

export interface PersistenceOptions {
  /** Test için: gerçek `openAppDb` yerine verilir. */
  openDb?: () => Db;
  /** K10 uyarısı. Varsayılan `Alert`; test için değiştirilebilir. */
  onSaveFailed?: () => void;
}

let started: PersistenceStart | null = null;
let unsubscribers: (() => void)[] = [];

// Açık canlı bağlantı ve persister modülde durur (F1-11: yedek modülü buradan alır).
let liveDb: Db | null = null;
let persister: Persister | null = null;
let warned = false;
let failedAttempt: PersistedState | null = null;
/** `reloadFromDb` üç store'u sırayla hydrate eder; arada abone flush'ı yarım durumu yazmasın. */
let suspended = false;

function currentState(): PersistedState {
  return {
    customers: useCustomerStore.getState().customers,
    orders: useMeasurementStore.getState().orders,
    brands: useCatalogStore.getState().brands,
    fabrics: useCatalogStore.getState().fabrics,
    pleatTypes: useCatalogStore.getState().pleatTypes,
    productVariants: useCatalogStore.getState().productVariants,
    contractClauses: useCatalogStore.getState().contractClauses,
    settings: useCatalogStore.getState().settings,
  };
}

function defaultSaveFailedAlert(): void {
  // `react-native` burada tembel yüklenir: bu modül Node testlerinde de import edilir.
  const { AppAlert } = require('../store/alertStore') as typeof import('../store/alertStore');
  AppAlert.alert('Kaydedilemedi', `Son değişiklik ${deviceText('tablete', 'telefona')} yazılamadı. Bir sonraki değişiklikte yeniden denenecek.`);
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
  let maxOrderNumber: number;
  let lastBackupAt: string | null;
  try {
    const db = openDb();
    migrate(db);
    loaded = loadAll(db);
    maxOrderNumber = loadMaxOrderNumber(db);
    lastBackupAt = readLastBackupAt(db);
    persister = createPersister(db, loaded);
    liveDb = db;
  } catch (error) {
    liveDb = null;
    persister = null;
    started = { ok: false, error };
    return started;
  }

  useCustomerStore.getState().hydrateCustomers(loaded.customers);
  useCatalogStore.getState().hydrateCatalog(loaded);
  useMeasurementStore.getState().hydrateOrders(loaded.orders, maxOrderNumber);
  useBackupStore.getState().setLastBackupAt(lastBackupAt);

  const flush = () => {
    if (suspended || persister === null) return;
    const state = currentState();
    if (
      failedAttempt !== null &&
      failedAttempt.customers === state.customers &&
      failedAttempt.orders === state.orders &&
      failedAttempt.brands === state.brands &&
      failedAttempt.fabrics === state.fabrics &&
      failedAttempt.pleatTypes === state.pleatTypes &&
      failedAttempt.productVariants === state.productVariants &&
      failedAttempt.contractClauses === state.contractClauses &&
      failedAttempt.settings === state.settings
    ) {
      return; // aynı başarısız durum: yalnız UI değişti, yeniden deneme bir sonraki gerçek değişiklikte
    }

    const result = persister.flush(state);
    if (result.status === 'written') {
      warned = false;
      failedAttempt = null;
      notifyPersisted();
    } else if (result.status === 'failed') {
      failedAttempt = state;
      if (!warned) {
        warned = true;
        onSaveFailed();
      }
    }
  };

  unsubscribers = [
    useCustomerStore.subscribe(flush),
    useMeasurementStore.subscribe(flush),
    useCatalogStore.subscribe(flush),
  ];

  started = { ok: true };
  return started;
}

/** Kalıcılık başlamadıysa hata atar. Yedek modülü canlı bağlantıyı buradan alır (F1-11). */
export function getAppDb(): Db {
  if (liveDb === null) throw new Error('Kalıcılık başlatılmadı.');
  return liveDb;
}

/** Store'lar şu an veritabanından yeniden mi kuruluyor: abone, çekilen veriyi kullanıcı yazımından ayırır. */
export function isReloadingFromDb(): boolean {
  return suspended;
}

/** `reloadFromDb` bitince çağrılanlar (Teslim Revize AK: teslim bildirimleri yeniden kurulur). Kalıcılık bunları tanımaz. */
const reloadListeners = new Set<() => void>();

/** Her başarılı yazımdan sonra çağrılanlar (Senkron K4b-3: yazımdan 5 sn sonra tur). Kalıcılık bunları tanımaz. */
const persistedListeners = new Set<() => void>();

/** Başarılı yazım dinleyicisi ekler; dönen fonksiyon çıkarır. Hata atan dinleyici yazımı bozmaz. */
export function onPersisted(listener: () => void): () => void {
  persistedListeners.add(listener);
  return () => {
    persistedListeners.delete(listener);
  };
}

function notifyPersisted(): void {
  for (const listener of persistedListeners) {
    try {
      listener();
    } catch {
      // Dinleyici hatası yazımı başarısız göstermez.
    }
  }
}

/** Geri yüklemeden sonra çağrılacak dinleyici ekler; dönen fonksiyon çıkarır. Hata atan dinleyici kalıcılığı bozmaz. */
export function onReloadedFromDb(listener: () => void): () => void {
  reloadListeners.add(listener);
  return () => {
    reloadListeners.delete(listener);
  };
}

/**
 * Y3: veritabanından yeniden kurar. Sıra `startPersistence`la aynı:
 * `loadAll` → persister tabanı yüklenene çekilir → SONRA store'lar hydrate
 * edilir (yoksa abone flush eski/yeni farkını yazmaya kalkar). Bekleyen
 * başarısız yazım ve uyarı durumu sıfırlanır.
 */
export function reloadFromDb(options: { changedOrderIds?: ReadonlySet<string> } = {}): void {
  const db = getAppDb();
  const loaded = loadAll(db);
  const maxOrderNumber = loadMaxOrderNumber(db);
  persister = createPersister(db, loaded);
  warned = false;
  failedAttempt = null;

  suspended = true;
  try {
    useCustomerStore.getState().hydrateCustomers(loaded.customers);
    useCatalogStore.getState().hydrateCatalog(loaded);
    // Senkron çekmesi (K5-4, Tablet Canlı B2): açık ölçü ekranının seçimi korunur. `changedOrderIds` verilmezse
    // (yedekten geri yükleme) her şey sıfırlanır.
    useMeasurementStore.getState().hydrateOrders(loaded.orders, maxOrderNumber, { changedOrderIds: options.changedOrderIds });
  } finally {
    suspended = false;
  }
  for (const listener of reloadListeners) {
    try {
      listener();
    } catch {
      // Dinleyici hatası yedekten geri yüklemeyi başarısız göstermez.
    }
  }
}

/** YALNIZ testler: aboneliği söker ve idempotentlik durumunu sıfırlar. */
export function resetPersistenceForTests(): void {
  for (const unsubscribe of unsubscribers) unsubscribe();
  unsubscribers = [];
  started = null;
  liveDb = null;
  persister = null;
  warned = false;
  failedAttempt = null;
  suspended = false;
  reloadListeners.clear();
  persistedListeners.clear();
}
