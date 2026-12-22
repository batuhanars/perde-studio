import { mailtoUrl, sendMessage, sendSubject, whatsappNumber, whatsappUrl } from './sendLinks';

describe('whatsappNumber', () => {
  it('baştaki 0 -> 90, boşluk ve işaretler atılır', () => {
    expect(whatsappNumber('0216 444 55 66')).toBe('902164445566');
    expect(whatsappNumber('0 (532) 111-22-33')).toBe('905321112233');
  });
  it('90 ile başlayan aynen; +90 ve 0090 de', () => {
    expect(whatsappNumber('902164445566')).toBe('902164445566');
    expect(whatsappNumber('+90 532 111 22 33')).toBe('905321112233');
    expect(whatsappNumber('0090 532 111 22 33')).toBe('905321112233');
  });
  it('başında hiçbiri olmayan 10 hane 90 alır', () => {
    expect(whatsappNumber('5321112233')).toBe('905321112233');
  });
  it('eksik, fazla, yabancı ya da boş numara null', () => {
    for (const bad of [null, '', 'abc', '0532 111', '0532 111 22 33 44', '+44 20 7946 0958']) expect(whatsappNumber(bad)).toBeNull();
  });
});

describe('gönderme bağlantıları', () => {
  it('whatsapp: numaralı ve numarasız; metin kodlanır', () => {
    expect(whatsappUrl('0216 444 55 66', 'a b\nc')).toBe('https://wa.me/902164445566?text=a%20b%0Ac');
    expect(whatsappUrl(null, 'x')).toBe('https://wa.me/?text=x');
    expect(whatsappUrl('12', 'x')).toBe('https://wa.me/?text=x');
  });
  it('mailto: adresli ve adressiz; konu ve metin kodlanır', () => {
    expect(mailtoUrl('a@b.com', 'Sipariş Föyü #8', 'Merhaba')).toBe('mailto:a@b.com?subject=Sipari%C5%9F%20F%C3%B6y%C3%BC%20%238&body=Merhaba');
    expect(mailtoUrl(null, 's', 'b')).toBe('mailto:?subject=s&body=b');
  });
  it('konu ve metin', () => {
    expect(sendSubject('Sipariş Föyü', '#8')).toBe('Sipariş Föyü #8');
    expect(sendMessage('Sipariş Föyü', '#8', 'Arslan Perde')).toBe('Merhaba, Sipariş Föyü (#8) ektedir.\nArslan Perde');
    expect(sendMessage('Müşteri Teklifi', '#8', null)).toBe('Merhaba, Müşteri Teklifi (#8) ektedir.');
  });
});
