import { backupFileName, backupStatus, BACKUP_REMINDER_DAYS, daysSince, formatBackupAge, formatBackupDate } from './backup';

/** Yerel saatle (Date bileşenleriyle) kurulan an: testler saat dilimine bağlı değil. */
const local = (y: number, mo: number, d: number, h = 0, mi = 0) => new Date(y, mo - 1, d, h, mi);

describe('daysSince', () => {
  it('aynı gün = 0', () => {
    expect(daysSince(local(2026, 10, 9, 8).toISOString(), local(2026, 10, 9, 23, 59))).toBe(0);
  });

  it('23:59 -> ertesi gün 00:01 = 1 gün (24 saat dilimi değil, yerel takvim günü)', () => {
    expect(daysSince(local(2026, 10, 9, 23, 59).toISOString(), local(2026, 10, 10, 0, 1))).toBe(1);
  });

  it('24 saatten fazla ama aynı takvim günü = 0', () => {
    expect(daysSince(local(2026, 10, 9, 0, 1).toISOString(), local(2026, 10, 9, 23, 59))).toBe(0);
  });

  it('ay ve yıl sınırı', () => {
    expect(daysSince(local(2026, 9, 28, 12).toISOString(), local(2026, 10, 5, 12))).toBe(7);
    expect(daysSince(local(2025, 12, 30, 12).toISOString(), local(2026, 1, 2, 12))).toBe(3);
  });

  it('DST geçişi günü bozmaz (Mart sonu / Ekim sonu)', () => {
    expect(daysSince(local(2026, 3, 28, 23).toISOString(), local(2026, 3, 29, 1))).toBe(1);
    expect(daysSince(local(2026, 3, 25, 12).toISOString(), local(2026, 4, 1, 12))).toBe(7);
    expect(daysSince(local(2026, 10, 24, 12).toISOString(), local(2026, 11, 1, 12))).toBe(8);
  });

  it('gelecekteki tarih (saat geri alınmış) 0 sayılır', () => {
    expect(daysSince(local(2026, 10, 12).toISOString(), local(2026, 10, 9))).toBe(0);
  });
});

describe('backupStatus', () => {
  const now = local(2026, 10, 20, 12);
  const ago = (days: number) => local(2026, 10, 20 - days, 9).toISOString();

  it('hiç yedek yok + kayıt yok -> due değil', () => {
    expect(backupStatus(null, false, now)).toEqual({ kind: 'none', due: false });
  });

  it('hiç yedek yok + kayıt var -> due', () => {
    expect(backupStatus(null, true, now)).toEqual({ kind: 'none', due: true });
  });

  it('eşik 7 takvim günü', () => {
    expect(BACKUP_REMINDER_DAYS).toBe(7);
    expect(backupStatus(ago(0), true, now)).toEqual({ kind: 'taken', days: 0, due: false });
    expect(backupStatus(ago(6), true, now)).toEqual({ kind: 'taken', days: 6, due: false });
    expect(backupStatus(ago(7), true, now)).toEqual({ kind: 'taken', days: 7, due: true });
    expect(backupStatus(ago(30), true, now)).toEqual({ kind: 'taken', days: 30, due: true });
  });

  it('kayıt yoksa eski yedekte de hatırlatma yok', () => {
    expect(backupStatus(ago(30), false, now)).toEqual({ kind: 'taken', days: 30, due: false });
  });
});

describe('formatBackupAge', () => {
  it('bugün · dün · N gün önce', () => {
    expect(formatBackupAge(0)).toBe('bugün');
    expect(formatBackupAge(1)).toBe('dün');
    expect(formatBackupAge(2)).toBe('2 gün önce');
    expect(formatBackupAge(5)).toBe('5 gün önce');
  });
});

describe('backupFileName', () => {
  it('sıfır dolgulu, yerel saat', () => {
    expect(backupFileName(local(2026, 10, 9, 14, 30))).toBe('Perde-Yedek-2026-10-09-1430.db');
    expect(backupFileName(local(2026, 1, 2, 3, 4))).toBe('Perde-Yedek-2026-01-02-0304.db');
    expect(backupFileName(local(2026, 12, 31, 23, 59))).toBe('Perde-Yedek-2026-12-31-2359.db');
  });
});

describe('formatBackupDate', () => {
  it('GG.AA.YYYY SS:DD, yerel saat, sıfır dolgulu', () => {
    const local = new Date(2026, 9, 9, 4, 5);
    expect(formatBackupDate(local.toISOString())).toBe('09.10.2026 04:05');
  });
});
