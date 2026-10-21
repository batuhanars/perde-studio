/**
 * Yedekleme hatırlatması ve dosya adı (F1-11 contract Y6, Y9). Saf: React ve
 * SQLite bilmez.
 */
export const BACKUP_REMINDER_DAYS = 7;

const MS_PER_DAY = 86_400_000;

/** Yerel takvim gününün UTC gece yarısı: gün farkı DST'den etkilenmesin. */
function localDayNumber(date: Date): number {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / MS_PER_DAY;
}

/**
 * Yerel takvim günü farkı (Y6): 23:59 ile ertesi gün 00:01 arası 1 gündür,
 * 24 saatlik dilim sayılmaz. Gelecekteki tarih (saat geri alınmış) 0 sayılır.
 */
export function daysSince(isoDate: string, now: Date): number {
  return Math.max(0, localDayNumber(now) - localDayNumber(new Date(isoDate)));
}

export type BackupStatus =
  | { kind: 'none'; due: boolean } // hiç yedek yok; due = kayıt var
  | { kind: 'taken'; days: number; due: boolean };

/** Kayıt yoksa hatırlatma yok (Y6): boş tablete yedek dayatılmaz. */
export function backupStatus(lastBackupAt: string | null, hasRecords: boolean, now: Date): BackupStatus {
  if (lastBackupAt === null) return { kind: 'none', due: hasRecords };
  const days = daysSince(lastBackupAt, now);
  return { kind: 'taken', days, due: hasRecords && days >= BACKUP_REMINDER_DAYS };
}

/** "bugün" · "dün" · "N gün önce". */
export function formatBackupAge(days: number): string {
  if (days <= 0) return 'bugün';
  if (days === 1) return 'dün';
  return `${days} gün önce`;
}

const pad = (value: number) => String(value).padStart(2, '0');

/** Y9: `Perde-Yedek-2026-10-09-1430.db`, yerel saat. */
export function backupFileName(now: Date): string {
  const date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  return `Perde-Yedek-${date}-${pad(now.getHours())}${pad(now.getMinutes())}.db`;
}

/** `GG.AA.YYYY SS:DD`, yerel saat (§5c onay metni, §6b panel). */
export function formatBackupDate(isoDate: string): string {
  const date = new Date(isoDate);
  return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
