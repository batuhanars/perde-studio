import { fileNamePart, pdfFileName } from './fileName';

describe('fileNamePart (A-f)', () => {
  it('Türkçe harfler ASCII olur, büyük/küçük harf korunur', () => {
    expect(fileNamePart('Çağrı Şükür Öztürk')).toBe('Cagri-Sukur-Ozturk');
    expect(fileNamePart('İPEK IŞIK')).toBe('IPEK-ISIK');
  });

  it('harf/rakam dışı diziler tek "-", baş ve son atılır', () => {
    expect(fileNamePart('  Ali  &  Veli ')).toBe('Ali-Veli');
  });

  it('boş, null ya da yalnız simge -> boş parça', () => {
    expect(fileNamePart('')).toBe('');
    expect(fileNamePart(null)).toBe('');
    expect(fileNamePart('—')).toBe('');
    expect(fileNamePart(' & ! ')).toBe('');
  });

  it('40 karakterde kesilir ve sonda "-" bırakmaz', () => {
    const long = `${'a'.repeat(39)} bcd`;
    expect(fileNamePart(long)).toBe('a'.repeat(39));
    expect(fileNamePart('b'.repeat(60))).toHaveLength(40);
  });
});

describe('pdfFileName', () => {
  it('ad varsa eklenir, küçük harf, numara yok; ad yoksa yalnız önek', () => {
    expect(pdfFileName('teklif', 'Ahmet Yılmaz')).toBe('teklif-ahmet-yilmaz.pdf');
    expect(pdfFileName('teklif', 'İPEK IŞIK')).toBe('teklif-ipek-isik.pdf');
    expect(pdfFileName('teklif', '&')).toBe('teklif.pdf');
    expect(pdfFileName('sozlesme', '—')).toBe('sozlesme.pdf');
    expect(pdfFileName('sozlesme', null)).toBe('sozlesme.pdf');
  });
});
