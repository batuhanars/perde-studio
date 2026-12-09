import type { AccessResult } from '@shared/domain/accountAccess';

/**
 * Abonelik şeridi metinleri (Kimlik K2 contract §7.4, Tablet W5b contract §3). Metinler harfiyen contract'tan
 * (kural 6: link, numara, ödeme yönlendirmesi yok).
 */

/** Owner'a, bitime 0..6 gün kala. `daysLeft` 0..6. */
export function subscriptionStripText(daysLeft: number): string {
  if (daysLeft <= 0) return 'Aboneliğiniz bugün bitiyor. Sistem yöneticinizle görüşün.';
  return `Aboneliğiniz ${daysLeft} gün sonra bitiyor. Sistem yöneticinizle görüşün.`;
}

/** 'YYYY-MM-DD' -> 'GG.AA.YYYY'. */
function formatDateKey(dateKey: string): string {
  const [year, month, day] = dateKey.split('-');
  return `${day}.${month}.${year}`;
}

/** Tolerans döneminde (yalnız owner): yeni kayıt yapılamayacağı tarih. */
export function graceStripText(readOnlyFrom: string): string {
  return `Hesabınızın süresi doldu. ${formatDateKey(readOnlyFrom)} tarihinden sonra yeni kayıt yapılamaz. Sistem yöneticinizle görüşün.`;
}

export const READ_ONLY_STRIP_TEXT = 'Hesabınız aktif değil. Kayıtlarınızı görebilir ve PDF alabilirsiniz. Sistem yöneticinizle görüşün.';

/**
 * Hangi şerit, kime (W5b §1): warning ve grace yalnız owner'a; readOnly herkese. Gösterilmeyecekse `null`.
 * Şerit kapatılamaz (kapatma düğmesi yok).
 */
export function subscriptionStripFor(access: AccessResult | null, role: 'owner' | 'staff' | null): string | null {
  if (access === null) return null;
  switch (access.kind) {
    case 'warning':
      return role === 'owner' ? subscriptionStripText(access.daysLeft) : null;
    case 'grace':
      return role === 'owner' ? graceStripText(access.readOnlyFrom) : null;
    case 'readOnly':
      return READ_ONLY_STRIP_TEXT;
    default:
      return null;
  }
}
