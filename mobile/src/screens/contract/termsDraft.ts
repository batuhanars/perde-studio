import { normalizeOptionalText } from '@shared/lib/text';

/**
 * Sözleşme ekranının ödeme şartları taslağı (Tablet Canlı B2-3). `null` = kullanıcı dokunmadı: ekran depodakini
 * gösterir (uzaktan gelen değer yansır) ve alandan çıkış / imza açılışı hiçbir şey yazmaz. Yazdıysa taslak geçerlidir.
 */
export function shownTerms(draft: string | null, stored: string | null): string {
  return draft ?? stored ?? '';
}

/** Depoya yazıldıktan sonra taslak: depoda duruyorsa biter; yazılamadıysa (sipariş salt okunur) metin kalır. */
export function draftAfterCommit(draft: string | null, stored: string | null): string | null {
  if (draft === null) return null;
  return normalizeOptionalText(draft) === stored ? null : draft;
}
