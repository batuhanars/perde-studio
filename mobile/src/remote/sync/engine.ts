import {
  applyPulledRows,
  clearSyncPending,
  clearSyncPendingIfRev,
  dropDeletedPending,
  markLiveRowsPending,
} from '../../persistence/applyRowOps';
import type { Db } from '@shared/persistence/db';
import type { TableName } from '@shared/persistence/rows';
import { parseSyncConflicts, type SyncConflict } from '@shared/sync/conflicts';
import { withPushParents } from '@shared/sync/pushParents';
import { buildPushPayload, type PushPayload } from '@shared/sync/pushPayload';
import { CURRENT_SCHEMA_VERSION } from '../../persistence/migrations';
import { hasLiveData, readParentRow, selectPendingRows } from '../../persistence/syncState';
import { toRemoteFailure } from '../errors';
import {
  fromCloud,
  localTableFor,
  toCloud,
  type CloudEntry,
  type CloudRow,
  type CloudTable,
  type PulledPayload,
} from '@shared/sync/mapping';

/**
 * Senkron motoru (Senkron K4b-3, contract §5, §6). Tek tur: ÖNCE gönder, SONRA çek. Supabase bilmez: ağ
 * `SyncTransport` arkasında (`transport.ts`), yerel depo `Db`, saklanan durum `SyncCachePort`; hepsi parametre,
 * bu yüzden gerçek SQLite ile ağsız test edilir. Eşzamanlılık (tek tur, katlanma) `syncStore`un işi.
 */

export type RejectReason = 'permission' | 'not_visible' | 'not_assignee' | 'edit_held' | 'invalid';

export interface SyncRejection {
  /** Yerel tablo (v27: bulutla aynı ad; fiyat tablosu reddedilirse o fiyat tablosu). `company_settings` -> `shop_settings`. */
  table: TableName;
  id: string;
  reason: RejectReason;
  detail: string;
  at: string;
}

export type { PushPayload };

export interface PushResponse {
  accepted: { table: string; id: string | null; row_version?: number }[];
  rejected: { table: string; id: string | null; reason: string; detail?: string }[];
  server_now?: string;
}

export interface SyncTransport {
  push(payload: PushPayload): Promise<PushResponse>;
  /** `cursor = null`: tam indirme. */
  pull(cursor: string | null): Promise<PulledPayload>;
}

export interface SyncCacheState {
  cursor: string | null;
  /**
   * İmlecin alındığı yerel şema sürümü (Teslim BB2). Yoksa (alan eklenmeden önceki kurulum) ya da güncel sürümden
   * küçükse eski sürümün gördüğü tablolar/sütunlar eksik olabilir: bir kez tam çekiş yapılır.
   */
  cursorSchema: number | null;
  lastSuccessAt: string | null;
  initialSyncDone: boolean;
  rejections: SyncRejection[];
  /** Son çekmedeki açık silme soruları ("Kalsın / Yine de Sil"). */
  conflicts: SyncConflict[];
}

export interface SyncCachePort {
  read(): SyncCacheState;
  write(patch: Partial<SyncCacheState>): void;
}

export interface EngineDeps {
  db: Db;
  transport: SyncTransport;
  cache: SyncCachePort;
  /**
   * Çekme yerel satırı değiştirdiyse store'ları yeniden kurar (`reloadFromDb`). Argüman: değişen satırların bağlı
   * olduğu sipariş kimlikleri (açık ölçü ekranı yalnız kendi siparişi değiştiyse sıfırlansın diye).
   */
  reload: (changedOrderIds: ReadonlySet<string>) => void;
  now: () => string;
  /**
   * Sunucu bir siparişin satırını `edit_held` ile reddetti (Web D1 §2d): sipariş başkasında. `detail` sunucunun
   * "<ad> düzenliyor" metni. Tablet siparişi salt okunura geçirir.
   */
  onEditHeld?: (orderId: string, detail: string) => void;
}

/** Gönderim parçası boyut sınırı (karakter, ~2 MB; contract §5.1 madde 2). */
export const PUSH_CHUNK_LIMIT = 2_000_000;

type AbortKind = 'offline' | 'error' | 'update_required';

/** Ağ hatasını (çevrimdışı) ve sürüm kapısını (K5) ötekilerden ayırır. */
function failureKind(error: unknown): AbortKind {
  const kind = toRemoteFailure(error).kind;
  if (kind === 'network') return 'offline';
  return kind === 'update_required' ? 'update_required' : 'error';
}

function failureMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** Ağ/sunucu hatası: tur biter, işaretler kalır. */
export class SyncAbort extends Error {
  readonly kind: AbortKind;
  constructor(kind: AbortKind, message: string) {
    super(message);
    this.name = 'SyncAbort';
    this.kind = kind;
  }
}

/** Çekilen bazı satırların bağlı olduğu kayıt yerelde yok; kalanlar yazıldı. Metinde müşteri verisi yoktur. */
export class OrphanRowsError extends SyncAbort {
  constructor(tables: readonly string[]) {
    super('error', `pull orphan rows: ${[...new Set(tables)].sort().join(', ')}`);
    this.name = 'OrphanRowsError';
  }
}

// ---------------------------------------------------------------------------
// Gönderim

interface Tracked {
  table: TableName;
  id: string;
  rev: number;
  /** Bu yerel satırın gideceği bulut anahtarları (`tablo:id`); hepsi kabul edilirse satır temiz. */
  keys: string[];
}

interface Group {
  /** Siparişe bağlı değilse `null` (müşteri, katalog, ayar: ilk parça). */
  orderKey: string | null;
  items: { tracked: Tracked; entries: CloudEntry[] }[];
  size: number;
}

const keyOf = (table: string, id: string | null): string => `${table}:${id ?? 'null'}`;

function orderKeyOf(entry: CloudEntry): string | null {
  if (entry.table === 'orders') return entry.id;
  const orderId = entry.row.order_id;
  return typeof orderId === 'string' ? orderId : null;
}

function addRejection(list: SyncRejection[], next: SyncRejection): void {
  const index = list.findIndex((item) => item.table === next.table && item.id === next.id);
  if (index === -1) list.push(next);
  else list[index] = next;
}

export interface PushResult {
  /** Bu turda bulutun kabul ettiği bulut satırı sayısı. */
  accepted: number;
  /** Bu turda sunucunun ya da eşlemenin reddettiği yerel satır sayısı. */
  rejected: number;
  chunks: number;
}

/**
 * Bekleyen satırları gönderir. Ağ hatasında `SyncAbort` fırlatır; o ana kadar kabul edilen parçaların işareti
 * zaten kalkmıştır. Reddedilmiş (ve henüz "Tamam" denmemiş) satırlar yeniden gönderilmez.
 */
export async function pushPending(deps: EngineDeps, restore = false): Promise<PushResult> {
  const { db, transport, cache, now } = deps;
  const rejections = [...cache.read().rejections];
  const skip = new Set(rejections.map((item) => `${item.table}:${item.id}`));
  const pending = selectPendingRows(db, skip);
  const result: PushResult = { accepted: 0, rejected: 0, chunks: 0 };
  if (pending.length === 0) return result;

  const groups = new Map<string | null, Group>();
  for (const item of pending) {
    const row = item.row as { id: string };
    const mapped = toCloud(item.table, item.row as never);
    if (!mapped.ok) {
      addRejection(rejections, { table: item.table, id: row.id, reason: 'invalid', detail: mapped.detail, at: now() });
      result.rejected += 1;
      continue;
    }
    const orderKey = orderKeyOf(mapped.entries[0]);
    let group = groups.get(orderKey);
    if (group === undefined) {
      group = { orderKey, items: [], size: 0 };
      groups.set(orderKey, group);
    }
    group.items.push({
      tracked: { table: item.table, id: row.id, rev: item.rev, keys: mapped.entries.map((entry) => keyOf(entry.table, entry.id)) },
      entries: mapped.entries,
    });
    group.size += mapped.entries.reduce((sum, entry) => sum + JSON.stringify(entry.row).length, 0);
  }

  // Parçalara böl: siparişe bağlı olmayanlar (müşteri, katalog, ayar) ilk parçada, sonra sipariş sipariş.
  const chunks: Group['items'][] = [];
  let current: Group['items'] = [];
  let currentSize = 0;
  const ordered = [...groups.values()].sort((a, b) => (a.orderKey === null ? -1 : b.orderKey === null ? 1 : 0));
  for (const group of ordered) {
    if (current.length > 0 && currentSize + group.size > PUSH_CHUNK_LIMIT) {
      chunks.push(current);
      current = [];
      currentSize = 0;
    }
    current.push(...group.items);
    currentSize += group.size;
  }
  if (current.length > 0) chunks.push(current);

  const saveRejections = () => cache.write({ rejections });
  try {
    for (const chunk of chunks) {
      const payload: PushPayload = {
        ...withPushParents(buildPushPayload(chunk.flatMap(({ entries }) => entries)), {
          customer: (id) => readParentRow(db, 'customers', id),
          room: (id) => readParentRow(db, 'rooms', id),
        }),
        ...(restore && { restore: true as const }),
      };

      let response: PushResponse;
      try {
        response = await transport.push(payload);
      } catch (error) {
        throw new SyncAbort(failureKind(error), failureMessage(error));
      }
      result.chunks += 1;

      const accepted = new Set(response.accepted.map((item) => keyOf(item.table, item.id)));
      const rejectedByKey = new Map(response.rejected.map((item) => [keyOf(item.table, item.id), item]));
      result.accepted += accepted.size;

      for (const { tracked, entries } of chunk) {
        const refused = tracked.keys.map((key) => rejectedByKey.get(key)).find((item) => item !== undefined);
        if (refused !== undefined) {
          const reason = normalizeReason(refused.reason);
          addRejection(rejections, {
            table: tracked.table,
            id: tracked.id,
            reason,
            detail: refused.detail ?? '',
            at: now(),
          });
          result.rejected += 1;
          const editHeldOrder = reason === 'edit_held' ? orderKeyOf(entries[0]) : null;
          if (editHeldOrder !== null) deps.onEditHeld?.(editHeldOrder, refused.detail ?? '');
        } else if (tracked.keys.every((key) => accepted.has(key))) {
          clearSyncPendingIfRev(db, tracked.table, tracked.id, tracked.rev);
        }
        // Ne kabul ne ret: sunucu bu satırı hiç anmadı; bekler, sonraki turda yeniden gider.
      }
      // Sunucunun, hiçbir yerel satırla eşleşmeyen reddi (olmamalı) yine de kaybolmasın.
      const trackedKeys = new Set(chunk.flatMap(({ tracked }) => tracked.keys));
      for (const [key, item] of rejectedByKey) {
        if (trackedKeys.has(key)) continue;
        addRejection(rejections, {
          table: localTableFor(item.table as CloudTable | 'company_settings'),
          id: item.id ?? 'shop',
          reason: normalizeReason(item.reason),
          detail: item.detail ?? '',
          at: now(),
        });
        result.rejected += 1;
      }
      saveRejections();
    }
  } finally {
    saveRejections();
  }
  return result;
}

function normalizeReason(reason: string): RejectReason {
  return reason === 'permission' || reason === 'not_visible' || reason === 'not_assignee' || reason === 'edit_held' ? reason : 'invalid';
}

// ---------------------------------------------------------------------------
// Çekme

/**
 * Bir çekme: `cursor` ile çeker, yerele uygular, en az bir satır değiştiyse store'ları yeniler, imleci YALNIZ
 * uygulama başarılıysa saklar (`keepCursor`: hiç saklamaz). Dönen sayı değişen yerel satır sayısı.
 * Bağlı olduğu kayıt yerelde olmayan satır atlanır: kalanlar yazılır, imleç ilerlemez (satır kaybolmasın, sonraki tur
 * yeniden denensin) ve tur hatayla biter.
 */
export async function pullAndApply(deps: EngineDeps, cursor: string | null, keepCursor = false): Promise<number> {
  const { db, transport, cache, reload, now } = deps;
  let payload: PulledPayload;
  try {
    payload = await transport.pull(cursor);
  } catch (error) {
    throw new SyncAbort(failureKind(error), failureMessage(error));
  }
  const touchedOrderIds = new Set<string>();
  const orphans: string[] = [];
  const changed = applyPulledRows(db, fromCloud(payload), now(), touchedOrderIds, orphans);
  if (changed > 0) reload(touchedOrderIds);
  cache.write({ conflicts: parseSyncConflicts(payload.conflicts) });
  if (orphans.length > 0) throw new OrphanRowsError(orphans);
  if (!keepCursor) cache.write({ cursor: payload.cursor, cursorSchema: CURRENT_SCHEMA_VERSION, lastSuccessAt: now() });
  return changed;
}

/** Tam indirme: `cursor = null`; bitince bu cihaz bu firmayla ilk eşitlemeyi yapmış sayılır. */
export async function downloadAll(deps: EngineDeps): Promise<number> {
  let changed: number;
  try {
    changed = await pullAndApply(deps, null);
  } catch (error) {
    // Kayıtlar indi, yalnız bağlantısı eksik olanlar atlandı: "henüz gönderilmedi" durumuna düşmesin.
    if (error instanceof OrphanRowsError) deps.cache.write({ initialSyncDone: true });
    throw error;
  }
  deps.cache.write({ initialSyncDone: true });
  return changed;
}

// ---------------------------------------------------------------------------
// Tur ve ilk eşitleme

export type TurnOutcome =
  | { kind: 'done' }
  /** İlk eşitleme yapılmadı ve yerelde canlı veri var: düğmeyle başlar (K4c). Ağ çağrısı yapılmadı. */
  | { kind: 'awaiting_initial_upload' }
  | { kind: 'offline' }
  /** Sunucu bu istemci sürümünü kabul etmiyor (K5): işaretler yerinde, hiçbir şey silinmedi. */
  | { kind: 'update_required' }
  | { kind: 'error'; message: string };

/**
 * Bir senkron turu (§5, §6a). `initialSyncDone = false` iken normal tur ÇALIŞMAZ: yerel boşsa otomatik tam
 * indirme, doluysa hiçbir şey (düğme bekler).
 */
export async function runTurn(deps: EngineDeps): Promise<TurnOutcome> {
  try {
    if (!deps.cache.read().initialSyncDone) {
      if (hasLiveData(deps.db)) return { kind: 'awaiting_initial_upload' };
      dropDeletedPending(deps.db);
      await downloadAll(deps);
      return { kind: 'done' };
    }
    await pushPending(deps);
    const { cursor, cursorSchema } = deps.cache.read();
    // Sürüm yükseltmesi (BB2): imleç eski sürümle alındıysa bir kez tam çekiş (`cursor = null`). İtme önce yapıldı;
    // bekleyen satırlar `applyPulledRows`ta ezilmez (sync_pending = 1 atlanır), itme hatası/çevrimdışı çekişe varmaz.
    const needsFullPull = cursorSchema === null || cursorSchema < CURRENT_SCHEMA_VERSION;
    // Tam çekiş silinenleri getirmez: önce eski imleçle artımlı çekilir, yoksa başka cihazda silinen iş burada kalır.
    // İmleç bu adımda saklanmaz; tam çekiş yarıda kalırsa sonraki tur ikisini de yineler.
    if (needsFullPull && cursor !== null) await pullAndApply(deps, cursor, true);
    await pullAndApply(deps, needsFullPull ? null : cursor);
    return { kind: 'done' };
  } catch (error) {
    return outcomeOf(error);
  }
}

export type InitialUploadOutcome =
  | { kind: 'done' }
  /** Bir ya da daha çok satır reddedildi: `initialSyncDone` false kalır, liste `cache.rejections`ta. */
  | { kind: 'rejected'; count: number }
  | { kind: 'offline' }
  | { kind: 'update_required' }
  | { kind: 'error'; message: string };

/**
 * İlk yükleme (§6b), düğmeyle: canlı satırları işaretle → parçalı gönder → ret yoksa tam indirme.
 * İdempotan: ret ya da ağ kesintisinden sonra yeniden çağrılabilir (önceki ret listesi temizlenir, hâlâ
 * reddedilen satırlar yeniden listelenir).
 */
export async function runInitialUpload(deps: EngineDeps): Promise<InitialUploadOutcome> {
  try {
    deps.cache.write({ rejections: [] });
    markLiveRowsPending(deps.db, deps.now());
    const pushed = await pushPending(deps, true);
    if (pushed.rejected > 0) return { kind: 'rejected', count: pushed.rejected };
    await downloadAll(deps);
    return { kind: 'done' };
  } catch (error) {
    return outcomeOf(error);
  }
}

function outcomeOf(error: unknown): { kind: 'offline' } | { kind: 'update_required' } | { kind: 'error'; message: string } {
  if (error instanceof SyncAbort) {
    if (error.kind === 'offline') return { kind: 'offline' };
    if (error.kind === 'update_required') return { kind: 'update_required' };
    return { kind: 'error', message: error.message };
  }
  return { kind: 'error', message: failureMessage(error) };
}

/**
 * Reddi "Tamam" der (K4c, contract §4.2): kayıt listeden çıkar, satırın bekleme işareti kalkar ve imlecin sürümü
 * sıfırlanır (`cursorSchema = null`, imleç silinenler için durur): sonraki tur tam çekme yapar, yerelle aynı satırlar atlanır, farklı olan sunucu hâliyle yazılır.
 * `table` verilmezse o `id`li bütün kayıtlar. Eşleşen kayıt yoksa hiçbir şey değişmez.
 */
export function acknowledgeRejection(deps: Pick<EngineDeps, 'db' | 'cache'>, id: string, table?: TableName): SyncRejection[] {
  const all = deps.cache.read().rejections;
  const matching = all.filter((item) => item.id === id && (table === undefined || item.table === table));
  for (const item of matching) clearSyncPending(deps.db, item.table, item.id);
  const remaining = all.filter((item) => !matching.includes(item));
  deps.cache.write(matching.length > 0 ? { rejections: remaining, cursorSchema: null } : { rejections: remaining });
  return remaining;
}
