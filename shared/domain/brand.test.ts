import { brandKey } from './brand';

// Bu liste `supabase/tests/brands.test.sql` 1a-1i ile aynı örnekleri taşır: iki dilde aynı sonuç.
describe('brandKey (bulutta app.brand_key ile birebir)', () => {
  it.each([
    ['Dowry Art', 'dowryart'],
    ['DowryArt', 'dowryart'],
    ['dowryart', 'dowryart'],
    ['Taç', 'tac'],
    ['Tac', 'tac'],
    ['TAÇ', 'tac'],
    ['A-OK', 'aok'],
    ['AOK', 'aok'],
    ['Aok', 'aok'],
    ['Winplus', 'winplus'],
    ['WinPlus', 'winplus'],
    ['Mercan 50', 'mercan50'],
    ['IŞIK', 'isik'],
    ['ışık', 'isik'],
    ['İpek', 'ipek'],
    ['Öz Güneş Ürün', 'ozgunesurun'],
    ['', ''],
    ['   ', ''],
    ['---', ''],
  ])('%j -> %j', (input, expected) => {
    expect(brandKey(input)).toBe(expected);
  });

  it('aynı anahtarı veren yazılışlar', () => {
    expect(brandKey('Dowry Art')).toBe(brandKey('DowryArt'));
    expect(brandKey('WinPlus')).toBe(brandKey('Winplus'));
    expect(brandKey('A-OK')).toBe(brandKey('aok'));
  });
});
