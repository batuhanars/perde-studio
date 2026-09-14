import { mergeTextClassName } from './textClassName';

const BODY = 'font-sans text-base text-text';

describe('mergeTextClassName', () => {
  it('className yoksa yalnız varyant sınıfını döner', () => {
    expect(mergeTextClassName(BODY, undefined)).toBe(BODY);
  });

  it('className boyut taşımıyorsa (yalnız renk/ağırlık) varyantın boyutu korunur', () => {
    expect(mergeTextClassName(BODY, 'font-sans-bold text-white')).toBe(
      'font-sans text-base text-text font-sans-bold text-white'
    );
  });

  it('className RASTGELE boyut taşıyorsa (G10g-4 kök neden) varyantın text-base\'i elenir', () => {
    const result = mergeTextClassName(BODY, 'font-sans-bold text-[22px] text-text');

    expect(result).not.toContain('text-base');
    expect(result).toBe('font-sans text-text font-sans-bold text-[22px] text-text');
  });

  it('className ADLI boyut taşıyorsa (text-xl) varyantın text-base\'i yine elenir', () => {
    const result = mergeTextClassName(BODY, 'text-xl');

    expect(result).not.toContain('text-base');
    expect(result).toBe('font-sans text-text text-xl');
  });

  it('renk sınıfı "text-" ile başlasa da boyut sanılıp elenmez (text-primary, text-text-muted)', () => {
    const withColorOverride = mergeTextClassName(BODY, 'text-primary');
    expect(withColorOverride).toBe('font-sans text-base text-text text-primary');

    const withMutedColor = mergeTextClassName(BODY, 'text-text-muted');
    expect(withMutedColor).toBe('font-sans text-base text-text text-text-muted');
  });

  it('geniş ölçek adları da (2xl, 9xl) boyut sayılır', () => {
    expect(mergeTextClassName(BODY, 'text-2xl')).not.toContain('text-base');
    expect(mergeTextClassName(BODY, 'text-9xl')).not.toContain('text-base');
  });

  it('boş className\'i olduğu gibi bırakır (elenecek bir şey yok)', () => {
    expect(mergeTextClassName(BODY, '')).toBe(`${BODY} `);
  });
});
