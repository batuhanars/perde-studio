/** Bir satıra sığdırılan en fazla seçim düğmesi; fazlası iki satıra bölünür (Teslim Revize BM-4). */
const MAX_IN_ONE_ROW = 6;

/**
 * Seçim düğmelerinin satırları. Kalabalık grup iki dengeli satır olur (7 -> 4 + 3); kısa kalan satır `null`
 * hücrelerle tamamlanır ki son satırın düğmeleri uzamasın.
 */
export function choiceRows<T>(items: readonly T[]): (T | null)[][] {
  if (items.length <= MAX_IN_ONE_ROW) return [[...items]];
  const columns = Math.ceil(items.length / 2);
  return [0, 1].map((row) => Array.from({ length: columns }, (_, column) => items[row * columns + column] ?? null));
}
