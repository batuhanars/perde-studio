import { applyRowOps } from './applyRowOps';
import type { Db } from '@shared/persistence/db';
import { defaultShopSettings } from '@shared/domain/catalog';
import { diffCatalog, diffCustomers, diffOrders } from './diff';
import type { PersistedState } from './loadAll';

export type FlushResult =
  | { status: 'unchanged' } // referanslar aynı: SQL'e hiç dokunulmadı
  | { status: 'written' }
  | { status: 'failed'; error: unknown }; // son yazılmış durum ilerlemedi (K10)

export interface Persister {
  /** Verilen durumu yazar. Hata ATMAZ: sonucu döner, uyarı kararı çağıranın (K10). */
  flush(state: PersistedState): FlushResult;
}

const EMPTY_STATE: PersistedState = {
  customers: [],
  orders: [],
  brands: [],
  fabrics: [],
  pleatTypes: [],
  productVariants: [],
  contractClauses: [],
  settings: defaultShopSettings(),
};

/**
 * Flush'ın hata/ilerleme mantığı (contract §4, K10). Son başarıyla yazılmış
 * durum `lastPersisted`te durur; yeni durumla farkı HER ZAMAN ondan hesaplanır.
 * Yazım başarısızsa `lastPersisted` ilerlemez, böylece bir sonraki flush
 * bekleyen farkı da yazar.
 *
 * `initial`: veritabanından yüklenen durum (S2'de hydrate'ten ÖNCE verilir).
 * Müşteri, katalog ve sipariş farkları tek işlemde yazılır: sipariş satırı müşteriye,
 * katman kumaşa FK ile bağlı, ikisi ayrı denense müşteri başarısızken FK hatası alınırdı.
 */
export function createPersister(
  db: Db,
  initial: PersistedState = EMPTY_STATE,
  now: () => string = () => new Date().toISOString(),
): Persister {
  let lastPersisted = initial;

  return {
    flush(state) {
      if (
        state.orders === lastPersisted.orders &&
        state.customers === lastPersisted.customers &&
        state.brands === lastPersisted.brands &&
        state.fabrics === lastPersisted.fabrics &&
        state.pleatTypes === lastPersisted.pleatTypes &&
        state.productVariants === lastPersisted.productVariants &&
        state.contractClauses === lastPersisted.contractClauses &&
        state.settings === lastPersisted.settings
      ) {
        return { status: 'unchanged' };
      }

      try {
        const ops = [
          ...diffCustomers(lastPersisted.customers, state.customers),
          ...diffCatalog(lastPersisted, state),
          ...diffOrders(lastPersisted.orders, state.orders),
        ];
        applyRowOps(db, ops, now());
      } catch (error) {
        return { status: 'failed', error };
      }

      lastPersisted = { ...state };
      return { status: 'written' };
    },
  };
}
