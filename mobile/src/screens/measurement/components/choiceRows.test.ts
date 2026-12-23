import { PRODUCT_GROUPS, PRODUCT_TYPES } from '@shared/domain/productTypes';
import { choiceRows } from './choiceRows';

/** Teslim Revize BM-4: Ürün Ekle'de kalabalık grup iki dengeli satıra bölünür. */
const items = (count: number) => Array.from({ length: count }, (_, index) => index);

describe('choiceRows', () => {
  it('6 ve altı: tek satır, dolgu hücresi yok', () => {
    for (const count of [1, 2, 3, 6]) expect(choiceRows(items(count))).toEqual([items(count)]);
  });

  it('7: 4 + 3; kısa satır boş hücreyle tamamlanır, düğmeler eşit genişlikte kalır', () => {
    expect(choiceRows(items(7))).toEqual([
      [0, 1, 2, 3],
      [4, 5, 6, null],
    ]);
  });

  it('8: 4 + 4; 9: 5 + 4', () => {
    expect(choiceRows(items(8))).toEqual([items(4), [4, 5, 6, 7]]);
    expect(choiceRows(items(9))).toEqual([items(5), [5, 6, 7, 8, null]]);
  });

  it('bugünkü gruplar: yalnız Mekanik bölünür', () => {
    const rows = PRODUCT_GROUPS.map(({ group }) => choiceRows(PRODUCT_TYPES.filter((definition) => definition.group === group)).length);
    expect(PRODUCT_GROUPS.map(({ group }) => group)).toEqual(['fabric', 'mechanical', 'other']);
    expect(rows).toEqual([1, 2, 1]);
  });
});
