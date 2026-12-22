import KvStore from 'expo-sqlite/kv-store';

import type { SyncCachePort, SyncCacheState, SyncRejection } from '../remote/sync/engine';

/**
 * Senkron durumunun saklanması (Senkron K4b-3, contract §5.3): `expo-sqlite/kv-store`, `authCache` deseni.
 * Yerel `perde.db`den ayrı; yedeğe girmez. Yalnız Çıkış Yap temizler (K6). Yalnız anahtar açıkken çağrılır.
 */
const CURSOR_KEY = 'perde.sync.cursor';
const CURSOR_SCHEMA_KEY = 'perde.sync.cursorSchema';
const LAST_SUCCESS_KEY = 'perde.sync.lastSuccessAt';
const INITIAL_DONE_KEY = 'perde.sync.initialSyncDone';
const REJECTIONS_KEY = 'perde.sync.rejections';

function readRejections(): SyncRejection[] {
  try {
    const raw = KvStore.getItemSync(REJECTIONS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SyncRejection[]) : [];
  } catch {
    return [];
  }
}

export function readSyncCache(): SyncCacheState {
  let cursor: string | null = null;
  let cursorSchema: number | null = null;
  let lastSuccessAt: string | null = null;
  let initialSyncDone = false;
  try {
    cursor = KvStore.getItemSync(CURSOR_KEY);
    const rawSchema = Number(KvStore.getItemSync(CURSOR_SCHEMA_KEY));
    cursorSchema = Number.isInteger(rawSchema) && rawSchema > 0 ? rawSchema : null; // alan yok -> eski sayılır
    lastSuccessAt = KvStore.getItemSync(LAST_SUCCESS_KEY);
    initialSyncDone = KvStore.getItemSync(INITIAL_DONE_KEY) === '1';
  } catch {
    // okunamayan depo = hiç eşitlenmemiş
  }
  return { cursor, cursorSchema, lastSuccessAt, initialSyncDone, rejections: readRejections() };
}

export function writeSyncCache(patch: Partial<SyncCacheState>): void {
  if (patch.cursor !== undefined) {
    if (patch.cursor === null) KvStore.removeItemSync(CURSOR_KEY);
    else KvStore.setItemSync(CURSOR_KEY, patch.cursor);
  }
  if (patch.cursorSchema !== undefined) {
    if (patch.cursorSchema === null) KvStore.removeItemSync(CURSOR_SCHEMA_KEY);
    else KvStore.setItemSync(CURSOR_SCHEMA_KEY, String(patch.cursorSchema));
  }
  if (patch.lastSuccessAt !== undefined) {
    if (patch.lastSuccessAt === null) KvStore.removeItemSync(LAST_SUCCESS_KEY);
    else KvStore.setItemSync(LAST_SUCCESS_KEY, patch.lastSuccessAt);
  }
  if (patch.initialSyncDone !== undefined) KvStore.setItemSync(INITIAL_DONE_KEY, patch.initialSyncDone ? '1' : '0');
  if (patch.rejections !== undefined) KvStore.setItemSync(REJECTIONS_KEY, JSON.stringify(patch.rejections));
}

/** Çıkış Yap (K6): `initialSyncDone` EN SON kalkar; ortada hata olursa durum "ilk yükleme yapıldı"da kalır, veri korunur. */
export function clearSyncCache(): void {
  KvStore.removeItemSync(CURSOR_KEY);
  KvStore.removeItemSync(CURSOR_SCHEMA_KEY);
  KvStore.removeItemSync(LAST_SUCCESS_KEY);
  KvStore.removeItemSync(REJECTIONS_KEY);
  KvStore.removeItemSync(INITIAL_DONE_KEY);
}

export const syncCachePort: SyncCachePort = { read: readSyncCache, write: writeSyncCache };
