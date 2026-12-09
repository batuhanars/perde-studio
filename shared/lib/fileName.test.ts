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

describe('pdfFileName sıra soneki (Revize Q3)', () => {
  it('ilk sipariş soneksiz, sonrakiler -2, -3; adsızda sonek yok', () => {
    expect(pdfFileName('sozlesme', 'Ayşe Yılmaz', 1)).toBe('sozlesme-ayse-yilmaz.pdf');
    expect(pdfFileName('sozlesme', 'Ayşe Yılmaz', 2)).toBe('sozlesme-ayse-yilmaz-2.pdf');
    expect(pdfFileName('teklif', 'Ayşe Yılmaz', 3)).toBe('teklif-ayse-yilmaz-3.pdf');
    expect(pdfFileName('teklif', null, 2)).toBe('teklif.pdf');
    expect(pdfFileName('teklif', '—', 4)).toBe('teklif.pdf');
  });
});
