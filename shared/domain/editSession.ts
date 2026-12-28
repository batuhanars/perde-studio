import type { EditHoldHolder } from './editHold';

/**
 * Panel ölçü düzenleyicisinin tutuş yaşam döngüsü kuralları (Web D4a3): saf, zamanlayıcısız; panel yalnız çağırır.
 * Tutuş web'de 30 dk'da düşer (D1). Kullanıcı çalıştıkça (yazma ya da alana odak) süre tazelenir; hareketsiz sekme tutuşu tutmaz.
 * Düşen tutuş kullanıcı dönünce sessizce yeniden alınır; yalnız iş başkasına geçtiyse uyarı çıkar (2026-12-28, sahibi).
 */

/** Tutuşun sunucuda düşme süresi (web istemcisi, D1 sahibi kararı 2). */
export const HOLD_TTL_MS = 30 * 60_000;
/** Etkinlik varsa tutuş en sık bu aralıkta tazelenir (TTL'in çok altında; sunucuya gereksiz yük yok). */
export const HOLD_REFRESH_MS = 5 * 60_000;

/**
 * Tutuş şimdi tazelenmeli mi: son tazelemeden `HOLD_REFRESH_MS` geçtiyse VE o günden beri kullanıcı etkin olduysa
 * (`lastActivityAt` son tazelemeden sonra). Hareketsizse tazelenmez, tutuş kendiliğinden düşer.
 */
export function shouldRefreshHold(input: { now: number; lastRefreshAt: number; lastActivityAt: number | null }): boolean {
  if (input.lastActivityAt === null || input.lastActivityAt <= input.lastRefreshAt) return false;
  return input.now - input.lastRefreshAt >= HOLD_REFRESH_MS;
}

/** Son başarılı tazelemeden beri TTL doldu mu: sunucu tutuşu düşürmüş olmalı (yerel tahmin, kesin durum sorgudan gelir). */
export function holdLapsedLocally(now: number, lastRefreshAt: number): boolean {
  return now - lastRefreshAt >= HOLD_TTL_MS;
}

/** Tutuş sorgusunun sahibine göre durum: bizde, düşmüş (kimsede yok) ya da başkasında. */
export type HoldOutcome = 'mine' | 'lapsed' | 'other';

export function holdOutcome(holder: Pick<EditHoldHolder, 'clientId'> | null, myClientId: string): HoldOutcome {
  if (holder === null) return 'lapsed';
  return holder.clientId === myClientId ? 'mine' : 'other';
}

/** İş başka birine geçince editörün üstünde gösterilecek metin (süre dolması söylenmez, düzenleme kendiliğinden sürer). */
export function holdLostText(hasUnsaved: boolean): string {
  const base = 'Bu işi şu an başka biri düzenliyor.';
  return hasUnsaved ? `${base} Kaydedilmemiş değişiklikleriniz var.` : base;
}
