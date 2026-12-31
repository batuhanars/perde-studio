import { parseRule, parseRules, rulesExampleRows } from './rulesExample';

const none = { minPliseM2: null, minMechanicalM2: null, quantityRoundStep: null };

it('boş kural yok demek, sıfır ve okunamayan metin geçersiz', () => {
  expect(parseRule('')).toBeNull();
  expect(parseRule('0,10')).toBe(0.1);
  expect(parseRule('0')).toBeUndefined();
  expect(parseRule('a')).toBeUndefined();
  expect(parseRules({ minPlise: '1', minMechanical: '', roundStep: '0' })).toBeNull();
  expect(parseRules({ minPlise: '1', minMechanical: '', roundStep: '' })).toEqual({ ...none, minPliseM2: 1 });
});

it('kuralsız örnek ham miktarı yazar', () => {
  expect(rulesExampleRows(none).map((row) => row.text)).toEqual(['0,39 m²', '1,21 m²', '5,23 mt']);
});

it('önce yuvarlar sonra en aza çıkarır; tülde en az uygulanmaz', () => {
  const rows = rulesExampleRows({ minPliseM2: 1, minMechanicalM2: 1.5, quantityRoundStep: 0.1 });
  expect(rows.map((row) => row.text)).toEqual(['0,39 m² → 1,00 m²', '1,21 m² → 1,50 m²', '5,23 mt → 5,30 mt']);
});
