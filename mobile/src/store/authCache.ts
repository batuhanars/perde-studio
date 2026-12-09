import KvStore from 'expo-sqlite/kv-store';

import type { AccountStatus } from '@shared/domain/accountAccess';

/**
 * Auth önbelleği (Kimlik K2, contract §5.1): `expo-sqlite/kv-store`, şifresiz,
 * gizli bilgi yok. Yerel `perde.db`den ayrı; yedeğe girmez. Yalnız
 * `AUTH_ENABLED` iken çağrılır (anahtar kapalıyken depoya yazım yok).
 */
const STATUS_KEY = 'perde.auth.status';
const CLOCK_KEY = 'perde.auth.clockHighWater';
const BOUND_KEY = 'perde.auth.boundCompanyId';

export interface CachedStatus {
  status: AccountStatus;
  /** Başarılı çağrının yapıldığı andaki cihaz saati (ms). */
  deviceNowAtFetch: number;
}

export function readCachedStatus(): CachedStatus | null {
  try {
    const raw = KvStore.getItemSync(STATUS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CachedStatus>;
    if (!parsed.status || typeof parsed.deviceNowAtFetch !== 'number') return null;
    return { status: parsed.status, deviceNowAtFetch: parsed.deviceNowAtFetch };
  } catch {
    return null;
  }
}

export function writeCachedStatus(value: CachedStatus): void {
  KvStore.setItemSync(STATUS_KEY, JSON.stringify(value));
}

export function clearCachedStatus(): void {
  KvStore.removeItemSync(STATUS_KEY);
}

/** Görülen en büyük cihaz saatini `max(eski, now)` ile günceller, yeni değeri döner. */
export function bumpClockHighWater(now: number): number {
  let previous = 0;
  try {
    previous = Number(KvStore.getItemSync(CLOCK_KEY) ?? 0);
    if (!Number.isFinite(previous)) previous = 0;
  } catch {
    previous = 0;
  }
  const next = Math.max(previous, now);
  if (next !== previous) KvStore.setItemSync(CLOCK_KEY, String(next));
  return next;
}

/**
 * Başarılı sunucu cevabında high-water doğrudan çekim anına çekilir (`max` değil):
 * tahmin zaten sunucu saatidir, eskiden ileri alınmış bir cihaz saati kalıcı
 * kilit üretmesin. Çevrimdışı yolda `bumpClockHighWater` aynen geçerli.
 */
export function resetClockHighWater(now: number): number {
  KvStore.setItemSync(CLOCK_KEY, String(now));
  return now;
}

export function readBoundCompanyId(): string | null {
  try {
    return KvStore.getItemSync(BOUND_KEY);
  } catch {
    return null;
  }
}

/** Tablete ilk girişte yazılır; yalnız Çıkış Yap yerel veriyi sildikten sonra kalkar (K6, §1.6). */
export function writeBoundCompanyId(companyId: string): void {
  KvStore.setItemSync(BOUND_KEY, companyId);
}

export function clearBoundCompanyId(): void {
  KvStore.removeItemSync(BOUND_KEY);
}
