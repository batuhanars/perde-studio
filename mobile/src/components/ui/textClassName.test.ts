import { mergeTextClassName } from './textClassName';

const BODY = 'font-sans text-base text-text';

describe('mergeTextClassName', () => {
  it('className yoksa yalnız varyant sınıfını döner', () => {
    expect(mergeTextClassName(BODY, undefined)).toBe(BODY);
  });

  it('className yalnız font ağırlığı taşıyorsa varyantın boyutu ve rengi korunur', () => {
    expect(mergeTextClassName(BODY, 'font-sans-bold')).toBe('font-sans text-base text-text font-sans-bold');
  });

  it('className RASTGELE boyut taşıyorsa (G10g-4 kök neden) varyantın text-base boyutu elenir, rengi kalır', () => {
    const result = mergeTextClassName(BODY, 'font-sans-bold text-[22px]');

    expect(result).not.toContain('text-base');
    expect(result).toBe('font-sans text-text font-sans-bold text-[22px]');
  });

  it('className ADLI boyut taşıyorsa (text-xl) varyantın text-base boyutu yine elenir', () => {
    const result = mergeTextClassName(BODY, 'text-xl');

    expect(result).not.toContain('text-base');
    expect(result).toBe('font-sans text-text text-xl');
  });

  it('D4: className yazı rengi verirse varyantın rengi elenir, boyutu kalır', () => {
    expect(mergeTextClassName(BODY, 'text-primary')).toBe('font-sans text-base text-primary');
    expect(mergeTextClassName(BODY, 'text-text-muted')).toBe('font-sans text-base text-text-muted');
    expect(mergeTextClassName('font-sans-medium text-sm text-text-secondary', 'text-danger-fg')).toBe(
      'font-sans-medium text-sm text-danger-fg'
    );
    expect(mergeTextClassName(BODY, 'text-[#5A6A6B]')).toBe('font-sans text-base text-[#5A6A6B]');
  });

  it('D4: boyut + renk birlikte verilince ikisi de elenir', () => {
    expect(mergeTextClassName(BODY, 'font-sans-bold text-[16px] text-white')).toBe(
      'font-sans font-sans-bold text-[16px] text-white'
    );
  });

  it('D4: hizalama sınıfı rengi elemez', () => {
    expect(mergeTextClassName(BODY, 'text-center')).toBe('font-sans text-base text-text text-center');
    expect(mergeTextClassName(BODY, 'text-right text-white')).toBe('font-sans text-base text-right text-white');
  });

  it('geniş ölçek adları da (2xl, 9xl) boyut sayılır', () => {
    expect(mergeTextClassName(BODY, 'text-2xl')).not.toContain('text-base');
    expect(mergeTextClassName(BODY, 'text-9xl')).not.toContain('text-base');
  });

  it('boş className\'i olduğu gibi bırakır (elenecek bir şey yok)', () => {
    expect(mergeTextClassName(BODY, '')).toBe(`${BODY} `);
  });
});
