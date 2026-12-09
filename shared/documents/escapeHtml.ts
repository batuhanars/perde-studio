/**
 * Kullanıcı metnini HTML'e güvenle gömer (PDF Belge B-j): `& < > " '`.
 * Belgedeki bütün kullanıcı metni (firma, müşteri, oda adı, kumaş, pile,
 * aksesuar adı) buradan geçer.
 */
export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
