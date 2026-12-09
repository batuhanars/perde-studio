import type { Db } from '@shared/persistence/db';
import { migrate } from './migrations';
import { useCustomerStore } from '../store/customerStore';
import { onPersisted, onReloadedFromDb, reloadFromDb, resetPersistenceForTests, startPersistence } from './startPersistence';
import { openNodeDb } from './testing/nodeDb';

// Teslim Revize AK: yedekten geri yüklemeden sonra (reloadFromDb) dinleyiciler çağrılır (bildirimler yeniden kurulur).

jest.mock('./expoDb', () => ({ openAppDb: () => { throw new Error('testte kullanılmaz'); } }));

function freshDb(): Db {
  const db = openNodeDb();
  migrate(db);
  return db;
}

afterEach(() => {
  resetPersistenceForTests();
});

describe('onReloadedFromDb', () => {
  it('reloadFromDb sonunda çağrılır; çıkarılan dinleyici çağrılmaz', () => {
    startPersistence({ openDb: freshDb });
    const kept = jest.fn();
    const removed = jest.fn();
    onReloadedFromDb(kept);
    onReloadedFromDb(removed)();
    reloadFromDb();
    expect(kept).toHaveBeenCalledTimes(1);
    expect(removed).not.toHaveBeenCalled();
  });

  it('hata atan dinleyici geri yüklemeyi bozmaz, sonraki dinleyici yine çağrılır', () => {
    startPersistence({ openDb: freshDb });
    const after = jest.fn();
    onReloadedFromDb(() => {
      throw new Error('bildirim kurulamadı');
    });
    onReloadedFromDb(after);
    expect(() => reloadFromDb()).not.toThrow();
    expect(after).toHaveBeenCalledTimes(1);
  });
});

// Senkron K4b-3: başarılı yazımdan sonra dinleyiciler (yazımdan 5 sn sonra tur).
describe('onPersisted', () => {
  it('yazım başarılıysa çağrılır; çıkarılan çağrılmaz; hata atan dinleyici yazımı bozmaz', () => {
    startPersistence({ openDb: freshDb });
    const kept = jest.fn();
    const removed = jest.fn();
    onPersisted(kept);
    onPersisted(removed)();
    onPersisted(() => {
      throw new Error('dinleyici hatası');
    });
    expect(useCustomerStore.getState().addCustomer({ name: 'Deneme', phone: '0500', address: 'Adres' })).not.toBeNull();
    expect(kept).toHaveBeenCalledTimes(1);
    expect(removed).not.toHaveBeenCalled();
  });
});
