import type { Order } from './order';
import type { Room } from './types';

/**
 * Tarayıcı yedeği ve "sunucudaki oda değişti mi" kuralları (Web D7a): saf, Vue'suz, depolamasız.
 * Panel `localStorage`a yalnız `serializeEditBackup` çıktısını yazar, okuduğunu `parseEditBackup`tan geçirir:
 * bozuk ya da eski şemalı yedek sessizce atılır (`null`), uygulama çökmez.
 */

/** Yedek şema sürümü; biçim değişirse artar, eski sürümlü yedek atılır. */
export const EDIT_BACKUP_VERSION = 1;

/**
 * Bir odanın içerik imzası: tüm odanın JSON'u üzerinden FNV-1a 32 bit özeti. İmza yalnız "aynı mı değişti mi"
 * sorusunu cevaplar (güvenlik değil); alan sırası kodla sabit olduğundan aynı oda aynı imzayı verir. Tam kopya
 * saklamaya göre yedeği küçük tutar.
 */
export function roomSignature(room: Room): string {
  const text = JSON.stringify(room);
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export interface EditBackup {
  version: number;
  userId: string;
  companyId: string;
  orderId: string;
  roomId: string;
  /** Yedeğin dayandığı `lastSaved` odasının imzası (yedeklendiği an sunucuda olan hâl). */
  baseSignature: string;
  /** Kaydedilmemiş taslak oda. */
  room: Room;
  /** Yedeğin yazıldığı an (ms). */
  savedAt: number;
}

export function editBackupKey(userId: string, companyId: string, orderId: string): string {
  return `perde.editBackup.${userId}.${companyId}.${orderId}`;
}

/** Bir kullanıcının tüm ölçü yedeklerinin anahtar öneki (Çıkış Yap'ta silmek için). */
export function editBackupKeyPrefix(userId: string): string {
  return `perde.editBackup.${userId}.`;
}

export function serializeEditBackup(backup: Omit<EditBackup, 'version'>): string {
  return JSON.stringify({ ...backup, version: EDIT_BACKUP_VERSION });
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isRoomShape = (value: unknown): value is Room =>
  isRecord(value) &&
  typeof value.id === 'string' &&
  typeof value.name === 'string' &&
  typeof value.sortIndex === 'number' &&
  Array.isArray(value.windows) &&
  value.windows.every((win) => isRecord(win) && typeof win.id === 'string');

/** Depodan okunan ham metni doğrular; geçersizse `null`. */
export function parseEditBackup(raw: string | null): EditBackup | null {
  if (raw === null) return null;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(value) || value.version !== EDIT_BACKUP_VERSION) return null;
  const { userId, companyId, orderId, roomId, baseSignature, savedAt, room } = value;
  if (
    typeof userId !== 'string' ||
    typeof companyId !== 'string' ||
    typeof orderId !== 'string' ||
    typeof roomId !== 'string' ||
    typeof baseSignature !== 'string' ||
    typeof savedAt !== 'number' ||
    !Number.isFinite(savedAt) ||
    !isRoomShape(room) ||
    room.id !== roomId
  ) {
    return null;
  }
  return { version: EDIT_BACKUP_VERSION, userId, companyId, orderId, roomId, baseSignature, savedAt, room };
}

/** Sunucudaki odanın, bir tabana (yedeğin ya da `lastSaved`'ın imzası) göre durumu. */
export type ServerRoomState = 'unchanged' | 'changed' | 'missing';

export function serverRoomState(baseSignature: string, serverOrder: Order, roomId: string): ServerRoomState {
  const serverRoom = serverOrder.rooms.find((room) => room.id === roomId);
  if (serverRoom === undefined) return 'missing';
  return roomSignature(serverRoom) === baseSignature ? 'unchanged' : 'changed';
}

/** Tutuş dönüşü: kirli odanın dayandığı `lastSaved` hâli sunucudakiyle karşılaştırılır. */
export function roomChangedWhileAway(lastSavedRoom: Room, serverOrder: Order): ServerRoomState {
  return serverRoomState(roomSignature(lastSavedRoom), serverOrder, lastSavedRoom.id);
}

/**
 * Ekran açılışında yedeğin sunucuya göre durumu:
 * - `gone`: oda sunucuda silinmiş; yalnız Sil sunulur.
 * - `identical`: taslak sunucudakiyle aynı; sunulacak bir şey yok (yedek silinir).
 * - `restorable`: Geri Yükle sunulur; `serverChanged` = oda yedekten sonra başka yerde de değişmiş (uyarı metni).
 */
export type BackupOffer =
  | { kind: 'gone' }
  | { kind: 'identical' }
  | { kind: 'restorable'; serverChanged: boolean };

export function backupOffer(backup: EditBackup, serverOrder: Order): BackupOffer {
  const serverRoom = serverOrder.rooms.find((room) => room.id === backup.roomId);
  if (serverRoom === undefined) return { kind: 'gone' };
  const serverSignature = roomSignature(serverRoom);
  if (serverSignature === roomSignature(backup.room)) return { kind: 'identical' };
  return { kind: 'restorable', serverChanged: serverSignature !== backup.baseSignature };
}
