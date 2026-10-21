// Site genelinde sabitler. Yer tutucular (sahibinden deger gelene kadar gecici) burada durur;
// hukuki metinlerdeki {{...}} alanlari derleme aninda bu degerlerle doldurulur (scripts/build-legal.mjs).
export const site = {
  name: 'Perde Studio',
  url: 'https://perdestudio.com.tr',
  tarih: '21 Ekim 2026',
  // PM yayindan once doldurur:
  ilIlce: 'Uşak/Merkez',
  il: 'Uşak',
  iletisim: 'iletisim@perdestudio.com.tr',
  // Referanslar: logo gelince yalniz `logo` alani dolar (public/ altindaki yol, ornek '/refs/diamond.png').
  references: [{ name: 'Diamond Perde Tasarım', city: 'Uşak', logo: '/references/diamond-perde-tasarim.png' }],
}
