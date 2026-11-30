/**
 * Abonelik/erişim hesabı (Kimlik K2, contract §6). Saf fonksiyonlar: saat,
 * depo, ağ yok. Supabase bilmez.
 */

/** `account_status()` dönüşü, uygulamanın kendi tipi (contract §4.3). */
export interface AccountStatus {
  memberId: string;
  fullName: string;
  role: 'owner' | 'staff';
  active: boolean;
  companyId: string;
  companyName: string;
  /** 'YYYY-MM-DD', son kullanım günü, dahil. */
  subscriptionEndsOn: string;
  /** ISO timestamptz, sunucu saati. */
  serverNow: string;
}

export type AccessResult =
  | { kind: 'open' }
  | { kind: 'warning'; daysLeft: number } // yalnız owner, 0..6
  | { kind: 'locked'; reason: 'subscription' | 'inactive' };

const DAY_MS = 86_400_000;
/** Uyarı şeridi eşiği: kalan gün 0..6 (son 7 gün). */
const WARNING_DAYS = 6;
/**
 * Abonelik günü İstanbul takvimine göre. Türkiye 2016'dan beri sabit UTC+3
 * (yaz saati yok); `Intl` saat dilimi veritabanına Hermes'te güvenilmez, bu
 * yüzden sabit ofset. Kural değişirse burası değişir.
 */
const ISTANBUL_OFFSET_MS = 3 * 3_600_000;

/**
 * Sunucu saatinin tahmini (ms). Geçen süre, cihaz saati ile görülen en büyük
 * cihaz saatinin (`clockHighWater`) büyüğünden ölçülür: saat geri alınırsa
 * tahmin geriye gitmez (en çok durur), ileri alınırsa erken ilerler.
 */
export function estimateServerNow(input: {
  serverNowAtFetch: number;
  deviceNowAtFetch: number;
  deviceNow: number;
  clockHighWater: number;
}): number {
  const elapsed = Math.max(0, Math.max(input.deviceNow, input.clockHighWater) - input.deviceNowAtFetch);
  return input.serverNowAtFetch + elapsed;
}

/** İstanbul takvim gününün UTC gece yarısı (ms). */
function istanbulDayStart(ms: number): number {
  return Math.floor((ms + ISTANBUL_OFFSET_MS) / DAY_MS) * DAY_MS;
}

/** 'YYYY-MM-DD' → o günün UTC gece yarısı (ms), `istanbulDayStart` ile aynı eksende. */
function dateKeyToDayStart(dateKey: string): number {
  const [year, month, day] = dateKey.split('-').map(Number);
  return Date.UTC(year, month - 1, day);
}

/** Bitiş gününe kalan tam gün (İstanbul takvimi). Bitiş günü 0, ertesi gün -1. */
export function daysLeft(subscriptionEndsOn: string, estimatedServerNow: number): number {
  return Math.round((dateKeyToDayStart(subscriptionEndsOn) - istanbulDayStart(estimatedServerNow)) / DAY_MS);
}

export function evaluateAccess(status: AccountStatus, estimatedServerNow: number): AccessResult {
  if (!status.active) return { kind: 'locked', reason: 'inactive' };
  const left = daysLeft(status.subscriptionEndsOn, estimatedServerNow);
  if (left < 0) return { kind: 'locked', reason: 'subscription' };
  if (status.role === 'owner' && left <= WARNING_DAYS) return { kind: 'warning', daysLeft: left };
  return { kind: 'open' };
}
