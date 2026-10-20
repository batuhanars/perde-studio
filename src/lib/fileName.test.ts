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
  it('ad varsa eklenir, yoksa eski biçim', () => {
    expect(pdfFileName('Teklif', 142, 'Ahmet Yılmaz')).toBe('Teklif-142-Ahmet-Yilmaz.pdf');
    expect(pdfFileName('Teklif', 142, '&')).toBe('Teklif-142.pdf');
    expect(pdfFileName('Sozlesme', 142, null)).toBe('Sozlesme-142.pdf');
  });
});
