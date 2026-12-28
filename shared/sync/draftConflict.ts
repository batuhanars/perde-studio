import type { Order } from '../domain/order';
import { orderChangeRows } from './orderRowsDiff';

/**
 * Bekleyen taslak (`base` → `draft`) gönderilirse sunucuda o arada değişmiş bir kaydı ezer mi? Yalnız ikisinin de dokunduğu
 * ve hâlâ farklı olan satır çakışmadır; sunucu taslağın değerini zaten taşıyorsa (yanıtı kaybolan yazma) çakışma yoktur.
 */
export function draftConflicts(base: Order, draft: Order, server: Order): boolean {
  const keysOf = (from: Order, to: Order): string[] =>
    orderChangeRows(from, to).map((entry) => `${entry.table}:${String(entry.row.id)}`);
  const theirs = new Set(keysOf(base, server));
  if (theirs.size === 0) return false;
  const different = new Set(keysOf(server, draft));
  return keysOf(base, draft).some((key) => theirs.has(key) && different.has(key));
}
