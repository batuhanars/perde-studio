import type { Db } from './db';
import { migrate } from './migrations';
import { onReloadedFromDb, reloadFromDb, resetPersistenceForTests, startPersistence } from './startPersistence';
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
